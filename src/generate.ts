/**
 * Generates a Vitest test file for each untested changed function.
 *
 * For every function the pipeline sends a prompt containing the module source,
 * the function's span, one existing test as a style sample and the import
 * specifier the generated file must use. The model output is stripped of
 * markdown fences, written under `.testgap/` and type-checked with
 * `tsc --noEmit`; one repair retry feeds the compiler errors back to the
 * model. Files that still fail are removed and reported.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import * as ts from "typescript";
import type { ChangedFunction } from "./functions.js";
import type { ChatMessage, ChatOptions, LlmResult, LlmUsage } from "./llm.js";
import { chatComplete } from "./llm.js";
import { maxTokens } from "./config.js";
import { findTestFiles } from "./untested.js";

/** How the generator talks to a model; injectable for tests and mocks. */
export type GenerateChat = (options: ChatOptions) => Promise<LlmResult>;

/** Options for a generation run. */
export interface GenerateOptions {
  /** Overrides the default `chatComplete` client. */
  readonly chat?: GenerateChat;
  readonly model?: string;
  readonly maxTokens?: number;
  /** Overrides the style sample picked from the repository's own tests. */
  readonly sampleTest?: string | null;
}

/** One successfully written and type-checked test file. */
export interface GeneratedTest {
  readonly func: ChangedFunction;
  /** Path of the written file, relative to the analysed root. */
  readonly path: string;
  readonly attempts: number;
}

/** Why generation did not produce a test for a function. */
export type GenerateFailureReason = "truncated" | "compile" | "model";

/** One function for which no type-checking test could be produced. */
export interface GenerateFailure {
  readonly func: ChangedFunction;
  readonly reason: GenerateFailureReason;
  readonly error: string;
}

/** Outcome of a generation run. */
export interface GenerateReport {
  readonly generated: readonly GeneratedTest[];
  readonly failures: readonly GenerateFailure[];
  /** Models the provider reported, in first-seen order. */
  readonly models: readonly string[];
  /** Token usage of every model call, including repair attempts. */
  readonly usage: LlmUsage;
  /** Token usage per reported model. */
  readonly usageByModel: Readonly<Record<string, LlmUsage>>;
  readonly durationMs: number;
}

const MAX_ATTEMPTS = 2;
const SAMPLE_MAX_LINES = 60;

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function slug(value: string): string {
  return value.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/**
 * Where the generated test for one function is written, relative to root.
 *
 * The file name is `<function>.testgap.test.ts` while the function name is
 * unique in the batch. When two changed functions share a name (for example
 * `calculate` in two modules), the file name gains a slug of the function's
 * id, so every function still gets exactly one file and nothing is
 * overwritten.
 */
export function generatedTestPath(
  func: ChangedFunction,
  siblings: readonly ChangedFunction[] = [func],
): string {
  const safe = func.name.replace(/[^A-Za-z0-9_]/g, "_");
  const collision = siblings.some(
    (other) => other.id !== func.id && other.name === func.name,
  );
  const fileName = collision
    ? `${safe}__${slug(func.id)}.testgap.test.ts`
    : `${safe}.testgap.test.ts`;
  return toPosix(join(".testgap", fileName));
}

/** Resolves the unique output path of every function in one batch. */
export function resolveTestPaths(
  functions: readonly ChangedFunction[],
): Map<string, string> {
  const paths = new Map<string, string>();
  for (const func of functions) {
    paths.set(func.id, generatedTestPath(func, functions));
  }
  return paths;
}

/** The import specifier a generated test must use for the module. */
export function importSpecifierFor(func: ChangedFunction, testPath: string): string {
  const moduleJs = `${func.file.replace(/\.(m|c)?tsx?$/, "")}.js`;
  const rel = toPosix(relative(dirname(testPath), moduleJs));
  return rel.startsWith(".") ? rel : `./${rel}`;
}

/** Removes markdown fences a model may have wrapped its answer in. */
export function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```[a-zA-Z]*\r?\n([\s\S]*?)\r?\n?```$/;
  const match = fenced.exec(trimmed);
  return match === null ? trimmed : (match[1] ?? trimmed).trim();
}

function sliceLines(source: string, startLine: number, endLine: number): string {
  return source
    .split(/\r?\n/)
    .slice(startLine - 1, endLine)
    .join("\n");
}

function truncate(source: string, maxLines: number): string {
  const lines = source.split(/\r?\n/);
  const head = lines.slice(0, maxLines).join("\n");
  return lines.length > maxLines ? `${head}\n... (truncated)` : head;
}

/**
 * Builds the prompt messages for one function.
 *
 * Exposed for tests: the same prompt is what the CLI and the repair retry use.
 */
export function buildPrompt(
  func: ChangedFunction,
  moduleSource: string,
  importSpecifier: string,
  testPath: string,
  sampleTest: string | null,
): readonly ChatMessage[] {
  const span = sliceLines(moduleSource, func.startLine, func.endLine);
  const sample = sampleTest === null ? "" : `
Style sample, an existing test from this repository (follow its conventions):

\`\`\`ts
${truncate(sampleTest, SAMPLE_MAX_LINES)}
\`\`\`
`;

  return [
    {
      role: "system",
      content:
        "You write Vitest tests for TypeScript functions. " +
        "Reply with the raw TypeScript test file content only: no prose, " +
        "no markdown fences.",
    },
    {
      role: "user",
      content: `Module \`${func.file}\`:

\`\`\`ts
${moduleSource}
\`\`\`

Function under test: \`${func.name}\` (${func.kind}, exported, lines ${func.startLine}-${func.endLine}):

\`\`\`ts
${span}
\`\`\`
${sample}
Write one Vitest test file for that function.

Hard rules:
- The file will be saved as \`${testPath}\`. Import the function from "${importSpecifier}". Never invent other imports from the module.
- Test only the public behaviour of the function. Never mock the function under test, its module, timers or the network.
- Import \`describe\`, \`it\` and \`expect\` from "vitest".
- Cover the normal cases and the error cases. The test must compile with strict TypeScript and must not depend on files outside the module.
- Output the complete TypeScript file content only.`,
    },
  ];
}

function buildRepairPrompt(
  func: ChangedFunction,
  previousOutput: string,
  errors: readonly string[],
): readonly ChatMessage[] {
  return [
    {
      role: "user",
      content: `Your previous test file for \`${func.name}\` did not type-check.

Compiler output:

\`\`\`
${errors.join("\n")}
\`\`\`

Previous output:

\`\`\`ts
${previousOutput}
\`\`\`

Rewrite the complete test file so it type-checks. Reply with the raw TypeScript file content only.`,
    },
  ];
}

function formatDiagnostic(diagnostic: ts.Diagnostic): string {
  const text = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  if (diagnostic.file !== undefined && diagnostic.start !== undefined) {
    const position = diagnostic.file.getLineAndCharacterOfPosition(
      diagnostic.start,
    );
    return `${diagnostic.file.fileName}(${position.line + 1},${
      position.character + 1
    }): error TS${diagnostic.code}: ${text}`;
  }
  return `error TS${diagnostic.code}: ${text}`;
}

/**
 * Type-checks one generated file with the TypeScript compiler API.
 *
 * The compiler is bundled into the build, so this works without any
 * `node_modules` of its own.
 */
const BASE_COMPILER_OPTIONS: ts.CompilerOptions = {
  noEmit: true,
  strict: true,
  exactOptionalPropertyTypes: true,
  noUncheckedIndexedAccess: true,
  noImplicitOverride: true,
  target: ts.ScriptTarget.ES2023,
  lib: ["lib.es2023.d.ts"],
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  skipLibCheck: true,
  forceConsistentCasingInFileNames: true,
};

/**
 * Compiler options for the analysed project, when it ships a tsconfig.
 *
 * Real projects rely on their own `lib`, `types`, `paths` and module settings;
 * ignoring them makes correct generated tests look broken. The generated file
 * is still never emitted.
 */
function projectCompilerOptions(root: string): ts.CompilerOptions | null {
  const configPath = join(root, "tsconfig.json");
  if (!existsSync(configPath)) {
    return null;
  }
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configFile.error !== undefined) {
    return null;
  }
  const parsed = ts.parseJsonConfigFileContent(
    configFile.config ?? {},
    ts.sys,
    root,
  );
  return parsed.options;
}

const MISSING_MODULE = /^Cannot find module '([^']+)'/;

/**
 * Drops "cannot find module" diagnostics for bare package or builtin imports.
 *
 * The analysed project's dependencies are not installed in the throwaway
 * tree, so their types cannot be checked; the runtime resolves them normally.
 * Missing relative modules stay errors, because those are real mistakes.
 */
function isIgnorableDiagnostic(diagnostic: ts.Diagnostic): boolean {
  if (diagnostic.code !== 2307) {
    return false;
  }
  const text = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  const match = MISSING_MODULE.exec(text);
  const specifier = match?.[1] ?? "";
  return specifier.length > 0 && !specifier.startsWith(".");
}

/**
 * Type-checks one generated file with the TypeScript compiler API.
 *
 * The compiler is bundled into the build, so this works without any
 * `node_modules` of its own.
 */
export function typeCheck(root: string, file: string): string[] {
  const projectOptions = projectCompilerOptions(root);
  const options: ts.CompilerOptions = {
    ...BASE_COMPILER_OPTIONS,
    ...(projectOptions ?? {}),
    noEmit: true,
    skipLibCheck: true,
  };
  const program = ts.createProgram({
    rootNames: [join(root, file)],
    options,
  });
  return ts
    .getPreEmitDiagnostics(program)
    .filter((diagnostic) => !isIgnorableDiagnostic(diagnostic))
    .map(formatDiagnostic);
}

function readSampleTest(root: string, override: string | null): string | null {
  if (override !== null && override !== undefined) {
    return readFileSync(join(root, override), "utf8");
  }
  const [first] = findTestFiles(root);
  if (first === undefined) {
    return null;
  }
  try {
    return readFileSync(join(root, first), "utf8");
  } catch {
    return null;
  }
}

/**
 * Generates, type-checks and writes one test file per function.
 *
 * Every function gets at most one repair retry after the first
 * type-check failure; a file that still fails is deleted and reported.
 */
export async function generateTests(
  root: string,
  functions: readonly ChangedFunction[],
  options: GenerateOptions = {},
): Promise<GenerateReport> {
  const chat = options.chat ?? chatComplete;
  const sampleTest =
    options.sampleTest === undefined
      ? readSampleTest(root, null)
      : options.sampleTest;

  const generated: GeneratedTest[] = [];
  const failures: GenerateFailure[] = [];
  const testPaths = resolveTestPaths(functions);
  const runStarted = Date.now();
  const models: string[] = [];
  const usageByModel: Record<string, LlmUsage> = {};
  let usage: LlmUsage = {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
  };

  for (const func of functions) {
    const testPath = testPaths.get(func.id) ?? generatedTestPath(func);
    const importSpecifier = importSpecifierFor(func, testPath);

    let moduleSource: string;
    try {
      moduleSource = readFileSync(join(root, func.file), "utf8");
    } catch (error) {
      failures.push({
        func,
        reason: "model",
        error: `cannot read ${func.file}: ${(error as Error).message}`,
      });
      continue;
    }

    let messages: readonly ChatMessage[] = buildPrompt(
      func,
      moduleSource,
      importSpecifier,
      testPath,
      sampleTest,
    );

    let lastErrors: string[] = [];
    let done = false;
    let truncated = false;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && !done; attempt += 1) {
      let answer: LlmResult;
      try {
        answer = await chat({
          messages,
          maxTokens: options.maxTokens ?? maxTokens(),
          temperature: 0,
          ...(options.model === undefined ? {} : { model: options.model }),
        });
      } catch (error) {
        failures.push({
          func,
          reason: "model",
          error: (error as Error).message,
        });
        break;
      }
      usage = {
        promptTokens: usage.promptTokens + answer.usage.promptTokens,
        completionTokens: usage.completionTokens + answer.usage.completionTokens,
        totalTokens: usage.totalTokens + answer.usage.totalTokens,
      };
      if (!models.includes(answer.model)) {
        models.push(answer.model);
      }
      const previous = usageByModel[answer.model] ?? {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
      };
      usageByModel[answer.model] = {
        promptTokens: previous.promptTokens + answer.usage.promptTokens,
        completionTokens:
          previous.completionTokens + answer.usage.completionTokens,
        totalTokens: previous.totalTokens + answer.usage.totalTokens,
      };

      if (answer.finishReason === "length") {
        // The output was cut off at the token budget even after the transport
        // retried once with double the budget. This is neither a compile nor a
        // test failure, so it gets its own reason.
        truncated = true;
        break;
      }

      const source = stripFences(answer.text);
      const absolute = join(root, testPath);
      mkdirSync(dirname(absolute), { recursive: true });
      writeFileSync(absolute, source.endsWith("\n") ? source : `${source}\n`);

      lastErrors = typeCheck(root, testPath);
      if (lastErrors.length === 0) {
        generated.push({ func, path: testPath, attempts: attempt });
        done = true;
        continue;
      }
      if (attempt < MAX_ATTEMPTS) {
        messages = [
          ...messages,
          ...buildRepairPrompt(func, source, lastErrors),
        ];
      }
    }

    if (!done) {
      rmSync(join(root, testPath), { force: true });
      if (truncated) {
        failures.push({
          func,
          reason: "truncated",
          error:
            "response truncated: output hit the token budget even after one doubled-budget retry",
        });
      } else {
        failures.push({
          func,
          reason: "compile",
          error: lastErrors.join("\n") || "no output produced",
        });
      }
    }
  }

  return {
    generated,
    failures,
    models,
    usage,
    usageByModel,
    durationMs: Date.now() - runStarted,
  };
}

// Re-exported so callers need only this module for the generation pipeline.
export type { ChatMessage, ChatOptions, LlmResult };
