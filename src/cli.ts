#!/usr/bin/env node
/**
 * Command-line entry point.
 *
 *   tsx src/cli.ts functions --diff <file> --root <dir>
 *   tsx src/cli.ts analyze   --diff <file> --root <dir>
 *   tsx src/cli.ts generate  --diff <file> --root <dir> [--mock <responses.json>]
 *   tsx src/cli.ts run       --diff <file> --root <dir> [--no-mutate]
 *   tsx src/cli.ts ping      [--mock <response.json>] [--model <id>]
 *
 * `functions` prints the changed functions as JSON; `analyze` prints a
 * one-line summary of how many changed functions no test exercises; `ping`
 * sends one tiny completion to Fireworks and prints the model, token count and
 * duration it received.
 *
 * `--mock <file>` answers the request from a canned chat-completion JSON file
 * instead of the network, and labels the output as mocked.
 */

import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseUnifiedDiff } from "./diff.js";
import { changedFunctions } from "./functions.js";
import { generateTests, type GenerateChat } from "./generate.js";
import { chatComplete, hasApiKey, LlmError } from "./llm.js";
import type { ChatOptions } from "./llm.js";
import { modelId } from "./llm.js";
import {
  buildReportData,
  renderReport,
  type CaughtMutant,
  type DroppedTest,
  type ReportFormat,
  type VerifiedTest,
} from "./report.js";
import {
  createWorkspace,
  removeWorkspace,
  runInWorkspace,
  verifyInWorkspace,
  type RunReport,
} from "./runner.js";
import { analyzeUsage } from "./untested.js";

interface Options {
  readonly diff: string | null;
  readonly root: string;
  readonly mock: string | null;
  readonly baseUrl: string | null;
  readonly model: string | null;
  readonly noMutate: boolean;
  readonly format: ReportFormat | null;
  readonly out: string | null;
}

const USAGE =
  "usage: cli <functions|analyze|generate|run|ping> [--diff <file>] " +
  "[--root <dir>] [--mock <response.json>] [--base-url <url>] " +
  "[--model <id>] [--no-mutate] [--format md|json] [--out <path>]";

function parseArgs(argv: readonly string[]): {
  command: string;
  options: Options;
} {
  const [command, ...rest] = argv;
  if (command === undefined) {
    throw new Error(USAGE);
  }
  let diff: string | null = null;
  let root = ".";
  let mock: string | null = null;
  let baseUrl: string | null = null;
  let model: string | null = null;
  let noMutate = false;
  let format: ReportFormat | null = null;
  let out: string | null = null;

  const valueOf = (index: number, flag: string): string => {
    const value = rest[index + 1];
    if (value === undefined) {
      throw new Error(`missing value for ${flag}`);
    }
    return value;
  };

  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index];
    if (arg === "--diff") {
      diff = valueOf(index, "--diff");
      index += 1;
    } else if (arg === "--root") {
      root = valueOf(index, "--root");
      index += 1;
    } else if (arg === "--mock") {
      mock = valueOf(index, "--mock");
      index += 1;
    } else if (arg === "--base-url") {
      baseUrl = valueOf(index, "--base-url");
      index += 1;
    } else if (arg === "--model") {
      model = valueOf(index, "--model");
      index += 1;
    } else if (arg === "--no-mutate") {
      noMutate = true;
    } else if (arg === "--format") {
      const value = valueOf(index, "--format");
      if (value !== "md" && value !== "json") {
        throw new Error(`unknown format: ${value}`);
      }
      format = value;
      index += 1;
    } else if (arg === "--out") {
      out = valueOf(index, "--out");
      index += 1;
    } else {
      throw new Error(`unknown argument: ${arg ?? ""}`);
    }
  }

  return {
    command,
    options: { diff, root, mock, baseUrl, model, noMutate, format, out },
  };
}

function requireDiff(options: Options): string {
  if (options.diff === null) {
    throw new Error("missing --diff <file>");
  }
  return options.diff;
}

function loadMockResponses(path: string): readonly unknown[] {
  const parsed: unknown = JSON.parse(readFileSync(resolve(path), "utf8"));
  let responses: readonly unknown[];
  if (Array.isArray(parsed)) {
    responses = parsed;
  } else if (parsed !== null && typeof parsed === "object") {
    const nested = (parsed as { responses?: unknown }).responses;
    responses = Array.isArray(nested) ? nested : [parsed];
  } else {
    responses = [parsed];
  }
  if (responses.length === 0) {
    throw new Error(`mock fixture ${path} contains no responses`);
  }
  return responses;
}

function makeMockFetch(responses: readonly unknown[]): typeof fetch {
  let index = 0;
  const impl = async (): Promise<Response> => {
    const body = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return impl as typeof fetch;
}

function makeChat(options: Options): {
  chat: GenerateChat | undefined;
  mocked: boolean;
} {
  if (options.mock === null) {
    return { chat: undefined, mocked: false };
  }
  const fetchImpl = makeMockFetch(loadMockResponses(options.mock));
  return {
    chat: async (opts: ChatOptions) => chatComplete({ ...opts, fetchImpl }),
    mocked: true,
  };
}

async function runPing(options: Options): Promise<number> {
  if (!hasApiKey()) {
    process.stderr.write("FIREWORKS_API_KEY not set\n");
    return 2;
  }

  let fetchImpl: typeof fetch | undefined;
  let mocked = false;
  if (options.mock !== null) {
    mocked = true;
    fetchImpl = makeMockFetch(loadMockResponses(options.mock));
  }

  try {
    const result = await chatComplete({
      messages: [{ role: "user", content: "Reply with the single word: pong." }],
      maxTokens: 16,
      ...(fetchImpl === undefined ? {} : { fetchImpl }),
      ...(options.baseUrl === null ? {} : { baseUrl: options.baseUrl }),
      ...(options.model === null ? {} : { model: options.model }),
    });
    const suffix = mocked ? " (mocked)" : "";
    process.stdout.write(
      `model=${result.model} tokens=${result.usage.totalTokens} ms=${result.ms}${suffix}\n`,
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return error instanceof LlmError ? 1 : 2;
  }
}

/** Runs the CLI and returns the process exit code. */
export async function main(argv: readonly string[]): Promise<number> {
  let parsed: { command: string; options: Options };
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }

  const { command, options } = parsed;

  if (options.out !== null && options.format === null) {
    process.stderr.write("--out requires --format md|json\n");
    return 2;
  }

  if (command === "ping") {
    return runPing(options);
  }

  if (
    command !== "functions" &&
    command !== "analyze" &&
    command !== "generate" &&
    command !== "run"
  ) {
    process.stderr.write(`unknown command: ${command}\n`);
    return 2;
  }

  let diffPath: string;
  try {
    diffPath = requireDiff(options);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }

  const diffText = readFileSync(resolve(diffPath), "utf8");
  const root = resolve(options.root);
  const functions = changedFunctions(root, parseUnifiedDiff(diffText));

  if (command === "functions") {
    process.stdout.write(`${JSON.stringify(functions, null, 2)}\n`);
    return 0;
  }

  const usage = analyzeUsage(root, functions);
  const targets = usage
    .filter((entry) => !entry.tested)
    .map((entry) => entry.function);
  const { chat, mocked } = makeChat(options);
  const generateOptions = {
    ...(chat === undefined ? {} : { chat }),
    ...(options.model === null ? {} : { model: options.model }),
  };

  if (command === "generate") {
    const report = await generateTests(root, targets, generateOptions);
    for (const entry of report.generated) {
      process.stdout.write(
        `wrote ${entry.path} (${entry.func.name}, attempt ${entry.attempts})\n`,
      );
    }
    for (const failure of report.failures) {
      process.stderr.write(`failed ${failure.func.id}: ${failure.error}\n`);
    }
    const suffix = mocked ? " (mocked)" : "";
    process.stdout.write(
      `${report.generated.length} generated, ${report.failures.length} failed${suffix}\n`,
    );
    return report.failures.length === 0 ? 0 : 1;
  }

  // `run` works entirely inside a throwaway copy: generation writes only into
  // the copy, so the analysed tree stays byte-for-byte unchanged.
  if (command === "run") {
    const runStarted = Date.now();
    const workspace = createWorkspace(root);
    try {
      const human = options.format === null;
      const report = await generateTests(workspace, targets, generateOptions);
      if (human) {
        for (const entry of report.generated) {
          process.stdout.write(
            `wrote ${entry.path} (${entry.func.name}, attempt ${entry.attempts})\n`,
          );
        }
      }
      for (const failure of report.failures) {
        process.stderr.write(`failed ${failure.func.id}: ${failure.error}\n`);
      }

      const files = report.generated.map((entry) => entry.path);
      const runReport: RunReport =
        files.length > 0
          ? runInWorkspace(workspace, files)
          : {
              results: [],
              passed: 0,
              failed: 0,
              skipped: 0,
              collectionErrors: [],
              exitCode: 0,
              timedOut: false,
              output: "",
              ok: true,
            };
      for (const test of runReport.results) {
        if (human) {
          process.stdout.write(
            `${test.status.toUpperCase()} ${test.file} > ${test.name} (${Math.round(test.durationMs)}ms)\n`,
          );
        }
        for (const message of test.failureMessages) {
          process.stderr.write(`${message}\n`);
        }
      }
      for (const failure of runReport.collectionErrors) {
        process.stderr.write(
          `ERROR ${failure.file.length > 0 ? failure.file : "vitest"}: ${failure.message}\n`,
        );
      }
      if (runReport.timedOut) {
        process.stderr.write("vitest run timed out\n");
      }

      let verified = 0;
      let dropped = 0;
      let failedBaseline = 0;
      const verifiedTests: VerifiedTest[] = [];
      const droppedTests: DroppedTest[] = [];
      for (const failure of report.failures) {
        droppedTests.push({
          functionId: failure.func.id,
          testFile: "",
          reason: `generation failed: ${failure.error.slice(0, 300)}`,
        });
      }
      if (!options.noMutate && report.generated.length > 0) {
        const entries = report.generated.map((entry) => ({
          func: entry.func,
          testFile: entry.path,
        }));
        const funcByTest = new Map(
          entries.map((entry) => [entry.testFile, entry.func]),
        );
        const outcomes = verifyInWorkspace(workspace, entries);
        for (const outcome of outcomes) {
          const describe = (id: string): CaughtMutant => {
            const mutant = outcome.mutants.find(
              (candidate) => candidate.id === id,
            );
            return {
              id,
              description: mutant?.description ?? "",
              line: mutant?.line ?? 0,
            };
          };
          for (const mutant of outcome.mutants) {
            const state = outcome.killed.includes(mutant.id)
              ? "KILLED"
              : outcome.survived.includes(mutant.id)
                ? "SURVIVED"
                : "ERROR";
            if (human) {
              process.stdout.write(
                `MUTANT ${state} ${mutant.id} (${mutant.description})\n`,
              );
            }
          }
          for (const error of outcome.errors) {
            process.stderr.write(`ERROR mutant ${error}\n`);
          }
          if (!outcome.baselinePassed) {
            failedBaseline += 1;
            droppedTests.push({
              functionId: outcome.functionId,
              testFile: outcome.testFile,
              reason: "failed on the unchanged head",
            });
            process.stderr.write(
              `ERROR baseline ${outcome.testFile}: failed on the unchanged head, not verified\n`,
            );
            rmSync(join(workspace, outcome.testFile), { force: true });
          } else if (outcome.verified) {
            verified += 1;
            verifiedTests.push({
              functionId: outcome.functionId,
              file: funcByTest.get(outcome.testFile)?.file ?? "",
              testFile: outcome.testFile,
              code: readFileSync(join(workspace, outcome.testFile), "utf8"),
              caught: outcome.killed.map(describe),
              mutantsTotal: outcome.mutants.length,
            });
          } else {
            dropped += 1;
            droppedTests.push({
              functionId: outcome.functionId,
              testFile: outcome.testFile,
              reason:
                outcome.mutants.length === 0
                  ? "no mutants could be generated"
                  : `passed all ${outcome.mutants.length} mutants`,
            });
            rmSync(join(workspace, outcome.testFile), { force: true });
          }
        }
      }

      if (options.format === null) {
        const suffix = mocked ? " (mocked)" : "";
        const headSummary = `${report.generated.length} generated, ${runReport.passed} pass on head`;
        const baselineSummary =
          failedBaseline > 0 ? `, ${failedBaseline} failed baseline` : "";
        process.stdout.write(
          options.noMutate
            ? `${headSummary}${suffix}\n`
            : `${headSummary}, ${verified} verified, ${dropped} dropped${baselineSummary}${suffix}\n`,
        );
        if (runReport.collectionErrors.length > 0) {
          process.stdout.write(
            `${runReport.collectionErrors.length} collection error(s)\n`,
          );
        }
        if (options.noMutate) {
          process.stdout.write("mutation stage skipped (--no-mutate)\n");
        }
      } else {
        const models =
          report.models.length > 0
            ? report.models
            : [options.model ?? modelId()];
        const data = buildReportData({
          generated: report.generated.length,
          passOnHead: runReport.passed,
          verifiedTests,
          dropped,
          failedBaseline,
          droppedTests,
          mocked,
          models,
          usageByModel:
            report.models.length > 0 ? report.usageByModel : {},
          usage: report.usage,
          durationMs: Date.now() - runStarted,
        });
        const text = renderReport(data, options.format);
        if (options.out === null) {
          process.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
        } else {
          writeFileSync(resolve(options.out), text);
        }
      }
      return runReport.ok &&
        report.failures.length === 0 &&
        failedBaseline === 0
        ? 0
        : 1;
  } finally {
    removeWorkspace(workspace);
  }
}

  const untested = usage
    .filter((entry) => !entry.tested)
    .map((entry) => entry.function.name)
    .sort();
  const names = untested.length > 0 ? untested.join(", ") : "none";
  process.stdout.write(
    `${usage.length} changed, ${untested.length} untested: ${names}\n`,
  );
  return 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = await main(process.argv.slice(2));
}
