#!/usr/bin/env node

// src/cli.ts
import { readFileSync as readFileSync6, realpathSync, rmSync as rmSync5, writeFileSync as writeFileSync4 } from "fs";
import { dirname as dirname6, join as join9, resolve as resolve2 } from "path";
import { fileURLToPath as fileURLToPath2, pathToFileURL } from "url";

// src/diff.ts
var HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
var DIFF_HEADER = /^diff --git "?a\/(.+?)"? "?b\/(.+?)"?$/;
var NO_NEWLINE_MARKER = "\\ No newline at end of file";
var RangeCollector = class {
  ranges = [];
  add(line) {
    const last = this.ranges[this.ranges.length - 1];
    if (last !== void 0 && last.end + 1 === line) {
      this.ranges[this.ranges.length - 1] = { start: last.start, end: line };
    } else {
      this.ranges.push({ start: line, end: line });
    }
  }
  toArray() {
    return this.ranges.map((range) => ({ start: range.start, end: range.end }));
  }
};
function emptyFile(oldPath, newPath) {
  return {
    oldPath,
    newPath,
    explicitStatus: null,
    hunks: [],
    added: new RangeCollector(),
    removed: new RangeCollector()
  };
}
function stripPrefix(path, prefix) {
  if (path === "/dev/null") {
    return null;
  }
  return path.startsWith(prefix) ? path.slice(prefix.length) : path;
}
function finishHunk(hunk) {
  return {
    oldStart: hunk.oldStart,
    oldCount: hunk.oldCount,
    newStart: hunk.newStart,
    newCount: hunk.newCount,
    addedRanges: hunk.added.toArray(),
    removedRanges: hunk.removed.toArray()
  };
}
function finishFile(file) {
  const status = file.explicitStatus ?? (file.oldPath === null ? "added" : file.newPath === null ? "deleted" : file.oldPath !== file.newPath ? "renamed" : "modified");
  return {
    oldPath: file.oldPath,
    newPath: file.newPath,
    status,
    addedRanges: file.added.toArray(),
    removedRanges: file.removed.toArray(),
    hunks: file.hunks.map((hunk) => ({ ...hunk }))
  };
}
function parseUnifiedDiff(text) {
  const files = [];
  const lines = text.split(/\r?\n/);
  let file = null;
  let hunk = null;
  for (const line of lines) {
    if (line === NO_NEWLINE_MARKER) {
      continue;
    }
    if (hunk !== null && (hunk.oldRemaining > 0 || hunk.newRemaining > 0)) {
      const marker = line.charAt(0);
      if (marker === "+") {
        hunk.added.add(hunk.newLine);
        file?.added.add(hunk.newLine);
        hunk.newLine += 1;
        hunk.newRemaining -= 1;
      } else if (marker === "-") {
        hunk.removed.add(hunk.oldLine);
        file?.removed.add(hunk.oldLine);
        hunk.oldLine += 1;
        hunk.oldRemaining -= 1;
      } else {
        hunk.oldLine += 1;
        hunk.newLine += 1;
        hunk.oldRemaining -= 1;
        hunk.newRemaining -= 1;
      }
      if (hunk.oldRemaining <= 0 && hunk.newRemaining <= 0) {
        file?.hunks.push(finishHunk(hunk));
        hunk = null;
      }
      continue;
    }
    if (line.startsWith("diff --git ")) {
      const match = DIFF_HEADER.exec(line);
      if (match === null) {
        throw new Error(`Unparseable diff header: ${line}`);
      }
      const oldPath = stripPrefix(match[1] ?? "", "a/");
      const newPath = stripPrefix(match[2] ?? "", "b/");
      if (file !== null) {
        files.push(finishFile(file));
      }
      file = emptyFile(oldPath, newPath);
      hunk = null;
      continue;
    }
    if (file === null) {
      if (line.startsWith("--- ")) {
        file = emptyFile(stripPrefix(line.slice(4), "a/"), null);
      }
      continue;
    }
    if (line.startsWith("new file mode")) {
      file.explicitStatus = "added";
      file.oldPath = null;
      continue;
    }
    if (line.startsWith("deleted file mode")) {
      file.explicitStatus = "deleted";
      file.newPath = null;
      continue;
    }
    if (line.startsWith("rename from ")) {
      file.explicitStatus = "renamed";
      file.oldPath = line.slice("rename from ".length);
      continue;
    }
    if (line.startsWith("rename to ")) {
      file.explicitStatus = "renamed";
      file.newPath = line.slice("rename to ".length);
      continue;
    }
    if (line.startsWith("--- ")) {
      file.oldPath = stripPrefix(line.slice(4), "a/");
      continue;
    }
    if (line.startsWith("+++ ")) {
      file.newPath = stripPrefix(line.slice(4), "b/");
      continue;
    }
    if (line.startsWith("@@")) {
      const match = HUNK_HEADER.exec(line);
      if (match === null) {
        throw new Error(`Unparseable hunk header: ${line}`);
      }
      const oldStart = Number(match[1]);
      const oldCount = match[2] === void 0 ? 1 : Number(match[2]);
      const newStart = Number(match[3]);
      const newCount = match[4] === void 0 ? 1 : Number(match[4]);
      hunk = {
        oldStart,
        oldCount,
        newStart,
        newCount,
        oldLine: oldStart,
        newLine: newStart,
        oldRemaining: oldCount,
        newRemaining: newCount,
        added: new RangeCollector(),
        removed: new RangeCollector()
      };
      if (oldCount === 0 && newCount === 0) {
        file.hunks.push(finishHunk(hunk));
        hunk = null;
      }
      continue;
    }
  }
  if (hunk !== null && file !== null) {
    file.hunks.push(finishHunk(hunk));
  }
  if (file !== null) {
    files.push(finishFile(file));
  }
  return files;
}

// src/functions.ts
import { readFileSync } from "fs";
import { join } from "path";
import * as ts from "typescript";
var SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts"];
var TEST_NAME_SEGMENTS = /* @__PURE__ */ new Set(["test", "spec", "test-prop", "test-d"]);
var TEST_FOLDERS = /* @__PURE__ */ new Set(["__tests__", "test", "tests"]);
var TEST_SETUP_PREFIXES = [
  "vitest.config",
  "vitest.setup",
  "jest.config",
  "jest.setup",
  "jest.teardown",
  "setupTests"
];
function toPosix(path) {
  return path.split("\\").join("/");
}
function isTestFile(path) {
  const parts = toPosix(path).split("/").pop()?.split(".") ?? [];
  if (parts.length < 2) {
    return false;
  }
  parts.pop();
  const firstTestSegment = parts.findIndex(
    (part) => TEST_NAME_SEGMENTS.has(part)
  );
  return firstTestSegment > 0;
}
function isTestSupportFile(path) {
  const posix = toPosix(path);
  if (isTestFile(posix)) {
    return true;
  }
  const segments = posix.split("/");
  const basename3 = segments[segments.length - 1] ?? "";
  if (segments.some(
    (segment, index) => index < segments.length - 1 && TEST_FOLDERS.has(segment)
  ) || TEST_SETUP_PREFIXES.some((prefix) => basename3.startsWith(prefix))) {
    return true;
  }
  return false;
}
function isSourceFile(path) {
  return SOURCE_EXTENSIONS.some((extension) => path.endsWith(extension));
}
function hasExportModifier(node) {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some(
    (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword
  );
}
function lineOf(sourceFile, position) {
  return sourceFile.getLineAndCharacterOfPosition(position).line + 1;
}
function spanOf(sourceFile, node) {
  const start = node.getStart(sourceFile);
  const end = Math.max(start, node.getEnd() - 1);
  return {
    startLine: lineOf(sourceFile, start),
    endLine: lineOf(sourceFile, end)
  };
}
function makeFunction(file, sourceFile, node, name, kind, className, exported) {
  const span = spanOf(sourceFile, node);
  const qualified = className === null ? name : `${className}.${name}`;
  return {
    id: `${file}#${qualified}`,
    file,
    name,
    kind,
    className,
    startLine: span.startLine,
    endLine: span.endLine,
    exported
  };
}
function collectFromStatement(file, sourceFile, statement, out) {
  if (ts.isFunctionDeclaration(statement)) {
    if (statement.name !== void 0 && statement.body !== void 0 && hasExportModifier(statement)) {
      out.push(
        makeFunction(file, sourceFile, statement, statement.name.text, "function", null, true)
      );
    }
    return;
  }
  if (ts.isVariableStatement(statement)) {
    for (const declaration of statement.declarationList.declarations) {
      const initializer = declaration.initializer;
      if (initializer !== void 0 && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)) && ts.isIdentifier(declaration.name)) {
        out.push(
          makeFunction(
            file,
            sourceFile,
            declaration,
            declaration.name.text,
            "arrow",
            null,
            hasExportModifier(statement)
          )
        );
      }
    }
    return;
  }
  if (ts.isClassDeclaration(statement) && hasExportModifier(statement)) {
    const className = statement.name?.text ?? "default";
    for (const member of statement.members) {
      if (ts.isMethodDeclaration(member) && member.body !== void 0 && !ts.isPrivateIdentifier(member.name) && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))) {
        out.push(
          makeFunction(
            file,
            sourceFile,
            member,
            member.name.text,
            "method",
            className,
            true
          )
        );
      }
    }
  }
}
function extractFunctions(file, source) {
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const out = [];
  for (const statement of sourceFile.statements) {
    collectFromStatement(file, sourceFile, statement, out);
  }
  return out;
}
function intersectsRanges(func, ranges) {
  return ranges.some(
    (range) => range.start <= func.endLine && func.startLine <= range.end
  );
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function exportedCallerOf(source, func) {
  const lines = source.split(/\r?\n/);
  const callPattern = new RegExp(`\\b${escapeRegExp(func.name)}\\s*\\(`);
  for (const candidate of extractFunctions(func.file, source)) {
    if (candidate.exported === false || candidate.id === func.id) {
      continue;
    }
    const body = lines.slice(candidate.startLine - 1, candidate.endLine).join("\n");
    if (callPattern.test(body)) {
      return candidate;
    }
  }
  return null;
}
function changedFunctions(root, diff) {
  const found = [];
  for (const file of diff) {
    const path = file.newPath;
    if (path === null || !isSourceFile(path) || isTestSupportFile(path)) {
      continue;
    }
    const ranges = file.addedRanges.length > 0 ? file.addedRanges : file.removedRanges;
    if (ranges.length === 0) {
      continue;
    }
    let source;
    try {
      source = readFileSync(join(root, path), "utf8");
    } catch {
      continue;
    }
    for (const func of extractFunctions(path, source)) {
      if (intersectsRanges(func, ranges)) {
        found.push(func);
      }
    }
  }
  return found.sort(
    (a, b) => a.file.localeCompare(b.file) || a.startLine - b.startLine
  );
}

// src/generate.ts
import {
  existsSync as existsSync2,
  mkdirSync,
  readFileSync as readFileSync3,
  rmSync,
  writeFileSync
} from "fs";
import { dirname as dirname2, extname, join as join3, relative as relative2, resolve, sep as sep2 } from "path";
import * as ts3 from "typescript";

// src/config.ts
var DEFAULT_MODEL = "auto";
function modelId() {
  const configured = process.env["TESTGAP_MODEL"];
  return configured !== void 0 && configured.length > 0 ? configured : DEFAULT_MODEL;
}
function explicitModel() {
  const configured = process.env["TESTGAP_MODEL"];
  return configured !== void 0 && configured.length > 0 ? configured : null;
}
var DEFAULT_MAX_TRACKED_FILES = 2e3;
function maxTrackedFiles() {
  const configured = Number(process.env["TESTGAP_MAX_TRACKED_FILES"]);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_MAX_TRACKED_FILES;
}
var DEFAULT_MAX_OLD_SPACE_MB = 2048;
function maxOldSpaceMb() {
  const configured = Number(process.env["TESTGAP_MAX_OLD_SPACE_MB"]);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_MAX_OLD_SPACE_MB;
}
var DEFAULT_MAX_TOKENS = 32768;
var DEFAULT_FUNCTION_BUDGET_MS = 9e4;
function functionBudgetMs() {
  const configured = Number(process.env["TESTGAP_FUNCTION_BUDGET_MS"]);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_FUNCTION_BUDGET_MS;
}
function maxTokens() {
  const configured = Number(process.env["TESTGAP_MAX_TOKENS"]);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_MAX_TOKENS;
}

// src/llm.ts
var LlmError = class extends Error {
  status;
  /** Usage the provider reported for the failed attempt, when it did. */
  usage;
  /** Model the provider reported for the failed attempt, when it did. */
  model;
  /** Every provider attempt made for this generation call, when known. */
  attempts;
  /** Retries made inside this generation call, when known. */
  retryCount;
  constructor(message, status, details) {
    super(message);
    this.name = "LlmError";
    this.status = status;
    this.usage = details?.usage;
    this.model = details?.model;
    this.attempts = details?.attempts;
    this.retryCount = details?.retryCount;
  }
};
var TimeBudgetError = class extends LlmError {
  constructor(message, details) {
    super(message, null, details);
    this.name = "TimeBudgetError";
  }
};
var DEFAULT_BASE_URL = "https://api.fireworks.ai/inference/v1";
var BASE_BACKOFF_MS = 250;
var MAX_BACKOFF_MS = 4e3;
var MAX_TOKENS_CAP = 32768;
function hasApiKey() {
  const key = process.env["FIREWORKS_API_KEY"];
  return key !== void 0 && key.length > 0;
}
function backoffMs(attempt) {
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}
function readUsage(response) {
  const usage = response.usage;
  const promptTokens = usage?.prompt_tokens ?? 0;
  const completionTokens = usage?.completion_tokens ?? 0;
  return {
    promptTokens,
    completionTokens,
    reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? promptTokens + completionTokens
  };
}
async function chatComplete(options) {
  const apiKey = options.apiKey ?? process.env["FIREWORKS_API_KEY"];
  if (apiKey === void 0 || apiKey.length === 0) {
    throw new LlmError("FIREWORKS_API_KEY not set", null);
  }
  const doFetch = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl ?? process.env["TESTGAP_FIREWORKS_BASE_URL"] ?? DEFAULT_BASE_URL;
  const url = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const model = options.model ?? modelId();
  const maxRetries = options.maxRetries ?? 3;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve3) => setTimeout(resolve3, ms)));
  const log = options.log ?? ((line) => process.stderr.write(`${line}
`));
  let currentMaxTokens = options.maxTokens ?? 256;
  let currentModel = model;
  let lowEffortRetried = false;
  let autoRetried = false;
  let fetchRetried = false;
  const deadline = options.deadlineMs;
  const remainingMs = () => deadline === void 0 ? Number.POSITIVE_INFINITY : deadline - Date.now();
  const attempts = [];
  const totalUsage = () => attempts.reduce(
    (sum, entry2) => ({
      promptTokens: sum.promptTokens + entry2.usage.promptTokens,
      completionTokens: sum.completionTokens + entry2.usage.completionTokens,
      reasoningTokens: sum.reasoningTokens + entry2.usage.reasoningTokens,
      totalTokens: sum.totalTokens + entry2.usage.totalTokens
    }),
    { promptTokens: 0, completionTokens: 0, reasoningTokens: 0, totalTokens: 0 }
  );
  const budgetError = (message, reported) => {
    const modelName = reported ?? attempts[attempts.length - 1]?.model ?? void 0;
    return new TimeBudgetError(message, {
      usage: totalUsage(),
      ...modelName === void 0 ? {} : { model: modelName },
      attempts,
      retryCount: Math.max(0, attempts.length - 1)
    });
  };
  const started = Date.now();
  for (let attempt = 0; ; attempt += 1) {
    const remainingBeforeRequest = remainingMs();
    if (remainingBeforeRequest <= 0) {
      throw budgetError("generation time budget spent before the request");
    }
    const body = JSON.stringify({
      model: currentModel,
      messages: options.messages,
      max_tokens: currentMaxTokens,
      temperature: options.temperature ?? 0,
      // Generation asks for low reasoning effort from the first request so
      // more of the answer budget is left for the test file itself; the
      // cut-off retry keeps low effort as well.
      ...lowEffortRetried ? { reasoning_effort: "low" } : options.reasoningEffort !== void 0 ? { reasoning_effort: options.reasoningEffort } : {}
    });
    let response;
    try {
      response = await doFetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`
        },
        body,
        ...deadline === void 0 ? {} : { signal: AbortSignal.timeout(Math.max(1, remainingBeforeRequest)) }
      });
    } catch (error) {
      if (deadline !== void 0 && remainingMs() <= 0) {
        throw budgetError("generation time budget spent during the request");
      }
      const message = error instanceof Error ? error.message : String(error);
      const cause = error.cause?.code;
      const transient = /fetch failed/i.test(message) || typeof cause === "string" && [
        "ECONNRESET",
        "ECONNREFUSED",
        "ETIMEDOUT",
        "EAI_AGAIN",
        "ENOTFOUND",
        "UND_ERR_SOCKET",
        "UND_ERR_CONNECT_TIMEOUT"
      ].includes(cause);
      if (transient && !fetchRetried) {
        if (remainingMs() <= 0) {
          throw budgetError("generation time budget spent before the fetch retry");
        }
        fetchRetried = true;
        log(
          `generation request failed with a transient fetch error (${message}); retrying once with backoff`
        );
        await sleep(backoffMs(0));
        continue;
      }
      throw new LlmError(`generation request failed: ${message}`, null);
    }
    if (response.ok) {
      let data;
      try {
        data = await response.json();
      } catch {
        throw new LlmError(
          `model response JSON was invalid (HTTP ${response.status})`,
          response.status
        );
      }
      const text = data.choices?.[0]?.message?.content ?? "";
      const finishReason = data.choices?.[0]?.finish_reason ?? null;
      const reportedModel = data.model ?? currentModel;
      const empty = text.trim().length === 0;
      attempts.push({
        model: reportedModel,
        finishReason,
        empty,
        usage: readUsage(data)
      });
      if (options.allowEmptyText !== true) {
        const cutOff = finishReason === "length";
        if (cutOff || empty) {
          const raised = currentMaxTokens >= MAX_TOKENS_CAP ? currentMaxTokens : MAX_TOKENS_CAP;
          const canRaise = raised > currentMaxTokens;
          if (!lowEffortRetried && (canRaise || empty)) {
            if (remainingMs() <= 0) {
              throw budgetError(
                "generation time budget spent before the retry",
                reportedModel
              );
            }
            lowEffortRetried = true;
            const budgetNote = canRaise ? `max_tokens=${currentMaxTokens} raised to ${raised}` : `max_tokens=${currentMaxTokens} (already at the cap)`;
            if (cutOff) {
              log(
                `model answer cut off at the token budget (finish_reason: length); retrying once with ${budgetNote} and low reasoning effort`
              );
            } else {
              log(
                `model returned an empty answer (finish_reason: ${finishReason ?? "none"}); retrying once with ${budgetNote} and low reasoning effort`
              );
            }
            currentMaxTokens = raised;
            continue;
          }
          if (cutOff && !empty) {
            log(
              `model answer cut off at the token budget (finish_reason: length); max_tokens is already at the cap (${MAX_TOKENS_CAP})`
            );
          }
        }
        if (empty) {
          if (!autoRetried) {
            if (remainingMs() <= 0) {
              throw budgetError(
                "generation time budget spent before the fresh auto call",
                reportedModel
              );
            }
            autoRetried = true;
            currentModel = "auto";
            log(
              `model returned an empty answer (finish_reason: ${finishReason ?? "none"}); retrying once as a fresh call with model auto`
            );
            continue;
          }
          throw new LlmError(
            `model returned an empty answer: text was empty (HTTP ${response.status}, finish_reason: ${finishReason ?? "none"})`,
            response.status,
            {
              usage: totalUsage(),
              model: reportedModel,
              attempts,
              retryCount: attempts.length - 1
            }
          );
        }
      }
      return {
        text,
        model: reportedModel,
        usage: totalUsage(),
        ms: Date.now() - started,
        finishReason,
        retryCount: attempts.length - 1,
        attempts
      };
    }
    const status = response.status;
    const retryable = status === 429 || status >= 500;
    if (retryable && attempt < maxRetries) {
      if (remainingMs() <= 0) {
        throw budgetError("generation time budget spent before the HTTP retry");
      }
      await sleep(backoffMs(attempt));
      continue;
    }
    const detail = (await response.text()).slice(0, 500);
    throw new LlmError(
      `chat completion failed with HTTP ${status}${detail.length > 0 ? `: ${detail}` : ""}`,
      status
    );
  }
}
var PROBE_MAX_TOKENS = 1024;
async function probeModel(options) {
  return chatComplete({
    messages: [{ role: "user", content: "ping" }],
    model: options.model,
    maxTokens: options.maxTokens ?? PROBE_MAX_TOKENS,
    allowEmptyText: true,
    ...options.baseUrl === void 0 ? {} : { baseUrl: options.baseUrl },
    ...options.fetchImpl === void 0 ? {} : { fetchImpl: options.fetchImpl },
    ...options.apiKey === void 0 ? {} : { apiKey: options.apiKey },
    ...options.sleep === void 0 ? {} : { sleep: options.sleep }
  });
}

// src/untested.ts
import { existsSync, readdirSync, readFileSync as readFileSync2 } from "fs";
import { dirname, join as join2, normalize, relative, sep } from "path";
import * as ts2 from "typescript";
var SKIP_DIRECTORIES = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  "dist",
  "coverage",
  ".testgap"
]);
function toPosix2(path) {
  return path.split(sep).join("/");
}
function walkFiles(directory) {
  const files = [];
  const visit = (current) => {
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry2 of entries) {
      if (entry2.isSymbolicLink()) {
        continue;
      }
      const path = join2(current, entry2.name);
      if (entry2.isDirectory()) {
        if (!SKIP_DIRECTORIES.has(entry2.name)) {
          visit(path);
        }
      } else if (entry2.isFile()) {
        files.push(path);
      }
    }
  };
  visit(directory);
  return files;
}
function findTestFiles(root) {
  return walkFiles(root).map((path) => toPosix2(relative(root, path))).filter((path) => isTestFile(path)).sort();
}
function resolveModulePath(root, fromFile, specifier) {
  if (!specifier.startsWith(".")) {
    return null;
  }
  let base = normalize(join2(dirname(fromFile), specifier));
  base = toPosix2(base);
  const stripped = base.replace(/\.(m|c)?jsx?$/, "");
  const candidates = [
    stripped,
    `${stripped}.ts`,
    `${stripped}.tsx`,
    `${stripped}.mts`,
    `${stripped}.cts`,
    `${stripped}/index.ts`,
    `${stripped}/index.tsx`
  ];
  for (const candidate of candidates) {
    if (isSourceFile(candidate) && existsSync(join2(root, candidate))) {
      return candidate;
    }
  }
  return null;
}
function parseTestFile(root, testFile) {
  const sourceFile = ts2.createSourceFile(
    testFile,
    readFileSync2(join2(root, testFile), "utf8"),
    ts2.ScriptTarget.Latest,
    true,
    ts2.ScriptKind.TS
  );
  const byModule = /* @__PURE__ */ new Map();
  for (const statement of sourceFile.statements) {
    if (!ts2.isImportDeclaration(statement)) {
      continue;
    }
    const specifier = statement.moduleSpecifier;
    if (!ts2.isStringLiteral(specifier)) {
      continue;
    }
    const resolved = resolveModulePath(root, testFile, specifier.text);
    if (resolved === null) {
      continue;
    }
    const imported = byModule.get(resolved) ?? [];
    byModule.set(resolved, imported);
    const clause = statement.importClause;
    if (clause === void 0 || clause.isTypeOnly) {
      continue;
    }
    if (clause.name !== void 0) {
      imported.push({ importedName: "default", localName: clause.name.text });
    }
    const bindings = clause.namedBindings;
    if (bindings === void 0) {
      continue;
    }
    if (ts2.isNamespaceImport(bindings)) {
      imported.push({ importedName: "*", localName: bindings.name.text });
    } else {
      for (const element of bindings.elements) {
        if (element.isTypeOnly) {
          continue;
        }
        imported.push({
          importedName: (element.propertyName ?? element.name).text,
          localName: element.name.text
        });
      }
    }
  }
  return {
    references: [...byModule.entries()].map(([modulePath, imported]) => ({
      testFile,
      modulePath,
      imported
    })),
    calls: collectCallSites(sourceFile)
  };
}
function collectCallSites(sourceFile) {
  const identifiers = /* @__PURE__ */ new Set();
  const members = /* @__PURE__ */ new Set();
  const visit = (node) => {
    if (ts2.isCallExpression(node)) {
      const callee = node.expression;
      if (ts2.isIdentifier(callee)) {
        identifiers.add(callee.text);
      } else if (ts2.isPropertyAccessExpression(callee) && ts2.isIdentifier(callee.expression)) {
        members.add(`${callee.expression.text}.${callee.name.text}`);
      }
    }
    ts2.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { identifiers, members };
}
function isCalled(reference, callSites, func) {
  if (reference.modulePath !== func.file) {
    return false;
  }
  return reference.imported.some((entry2) => {
    if (entry2.importedName === "*") {
      return callSites.members.has(`${entry2.localName}.${func.name}`);
    }
    return entry2.importedName === func.name && callSites.identifiers.has(entry2.localName);
  });
}
function analyzeUsage(root, functions) {
  const testFiles = findTestFiles(root);
  const references = [];
  for (const testFile of testFiles) {
    const parsed = parseTestFile(root, testFile);
    for (const reference of parsed.references) {
      references.push({ reference, calls: parsed.calls });
    }
  }
  return functions.map((func) => {
    const testFilesForFunction = references.filter(({ reference, calls }) => isCalled(reference, calls, func)).map(({ reference }) => reference.testFile);
    return {
      function: func,
      testFiles: testFilesForFunction,
      tested: testFilesForFunction.length > 0
    };
  });
}

// src/generate.ts
var MAX_ATTEMPTS = 3;
var SAMPLE_MAX_LINES = 60;
function toPosix3(path) {
  return path.split(sep2).join("/");
}
function slug(value) {
  return value.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function generatedTestPath(func, siblings = [func]) {
  const safe = func.name.replace(/[^A-Za-z0-9_]/g, "_");
  const collision = siblings.some(
    (other) => other.id !== func.id && other.name === func.name
  );
  const fileName = collision ? `${safe}__${slug(func.id)}.testgap.test.ts` : `${safe}.testgap.test.ts`;
  return toPosix3(join3(".testgap", fileName));
}
function resolveTestPaths(functions) {
  const paths = /* @__PURE__ */ new Map();
  for (const func of functions) {
    paths.set(func.id, generatedTestPath(func, functions));
  }
  return paths;
}
function importSpecifierFor(func, testPath) {
  const moduleJs = `${func.file.replace(/\.(m|c)?tsx?$/, "")}.js`;
  const rel = toPosix3(relative2(dirname2(testPath), moduleJs));
  return rel.startsWith(".") ? rel : `./${rel}`;
}
function stripFences(text) {
  const trimmed = text.trim();
  const fenced = /^```[a-zA-Z]*\r?\n([\s\S]*?)\r?\n?```$/;
  const match = fenced.exec(trimmed);
  return match === null ? trimmed : (match[1] ?? trimmed).trim();
}
function sliceLines(source, startLine, endLine) {
  return source.split(/\r?\n/).slice(startLine - 1, endLine).join("\n");
}
function truncate(source, maxLines) {
  const lines = source.split(/\r?\n/);
  const head = lines.slice(0, maxLines).join("\n");
  return lines.length > maxLines ? `${head}
... (truncated)` : head;
}
var MODULE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts"];
var JS_IMPORT_SOURCE = {
  ".js": [".ts", ".tsx"],
  ".mjs": [".mts"],
  ".cjs": [".cts"]
};
function resolveImportedFile(root, fromFile, specifier) {
  if (!specifier.startsWith(".")) {
    return null;
  }
  const base = join3(root, dirname2(fromFile), specifier);
  const candidates = [];
  const specifierExtension = extname(specifier);
  const mapped = JS_IMPORT_SOURCE[specifierExtension];
  if (mapped !== void 0) {
    const stem = base.slice(0, base.length - specifierExtension.length);
    for (const extension of mapped) {
      candidates.push(`${stem}${extension}`);
      candidates.push(`${stem}.d.ts`);
    }
  }
  for (const extension of MODULE_EXTENSIONS) {
    candidates.push(`${base}${extension}`);
    candidates.push(join3(base, `index${extension}`));
  }
  candidates.push(`${base}.d.ts`);
  candidates.push(join3(base, "index.d.ts"));
  candidates.push(base);
  for (const candidate of candidates) {
    if (existsSync2(candidate)) {
      return candidate;
    }
  }
  return null;
}
function collectImportedTypes(root, moduleFile, moduleSource) {
  const sourceFile = ts3.createSourceFile(
    moduleFile,
    moduleSource,
    ts3.ScriptTarget.Latest,
    true
  );
  const wanted = /* @__PURE__ */ new Map();
  for (const statement of sourceFile.statements) {
    if (!ts3.isImportDeclaration(statement)) {
      continue;
    }
    const specifier = statement.moduleSpecifier.text;
    const clause = statement.importClause;
    const named = clause?.namedBindings;
    if (named === void 0 || !ts3.isNamedImports(named)) {
      continue;
    }
    for (const element of named.elements) {
      const imported = (element.propertyName ?? element.name).text;
      const list = wanted.get(specifier) ?? [];
      if (!list.includes(imported)) {
        list.push(imported);
      }
      wanted.set(specifier, list);
    }
  }
  const declarations = [];
  for (const [specifier, names] of wanted) {
    const file = resolveImportedFile(root, moduleFile, specifier);
    if (file === null) {
      continue;
    }
    let importedSource;
    try {
      importedSource = readFileSync3(file, "utf8");
    } catch {
      continue;
    }
    const importedFile = ts3.createSourceFile(
      file,
      importedSource,
      ts3.ScriptTarget.Latest,
      true
    );
    for (const statement of importedFile.statements) {
      if ((ts3.isTypeAliasDeclaration(statement) || ts3.isInterfaceDeclaration(statement)) && names.includes(statement.name.text)) {
        declarations.push(
          importedSource.slice(statement.getFullStart(), statement.end).trim()
        );
      }
    }
  }
  return declarations.join("\n\n");
}
var REPAIR_DECLARATIONS_MAX_CHARS = 4096;
var REPAIR_IMPORT_DEPTH = 3;
function typeNamesFromErrors(errors) {
  const names = [];
  for (const error of errors) {
    for (const match of error.matchAll(/'([^']+)'/g)) {
      const raw = (match[1] ?? "").replace(/<.*$/, "").replace(/\[\]$/, "").trim();
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(raw) && !names.includes(raw)) {
        names.push(raw);
      }
    }
  }
  return names;
}
function collectRepairDeclarations(root, testPath, testSource, errors) {
  const names = typeNamesFromErrors(errors);
  if (names.length === 0) {
    return "";
  }
  const visited = /* @__PURE__ */ new Set([toPosix3(testPath)]);
  const queue = [];
  const enqueue = (sourceFile, fromFile, depth) => {
    if (depth >= REPAIR_IMPORT_DEPTH) {
      return;
    }
    for (const statement of sourceFile.statements) {
      if (!ts3.isImportDeclaration(statement)) {
        continue;
      }
      const specifier = statement.moduleSpecifier.text;
      const resolved = resolveImportedFile(root, fromFile, specifier);
      if (resolved === null) {
        continue;
      }
      const relativePath = toPosix3(relative2(root, resolved));
      if (!visited.has(relativePath)) {
        visited.add(relativePath);
        queue.push({ file: relativePath, depth: depth + 1 });
      }
    }
  };
  enqueue(
    ts3.createSourceFile(testPath, testSource, ts3.ScriptTarget.Latest, true),
    testPath,
    0
  );
  const declarations = /* @__PURE__ */ new Map();
  while (queue.length > 0) {
    const entry2 = queue.shift();
    if (entry2 === void 0) {
      break;
    }
    let text;
    try {
      text = readFileSync3(join3(root, entry2.file), "utf8");
    } catch {
      continue;
    }
    const sourceFile = ts3.createSourceFile(
      entry2.file,
      text,
      ts3.ScriptTarget.Latest,
      true
    );
    for (const statement of sourceFile.statements) {
      if (ts3.isInterfaceDeclaration(statement) || ts3.isTypeAliasDeclaration(statement)) {
        const name = statement.name.text;
        if (names.includes(name) && !declarations.has(name)) {
          declarations.set(
            name,
            text.slice(statement.getStart(sourceFile), statement.end).trim()
          );
        }
      } else if (ts3.isFunctionDeclaration(statement) && statement.name !== void 0) {
        const name = statement.name.text;
        if (names.includes(name) && !declarations.has(name)) {
          const end = statement.body !== void 0 ? statement.body.getStart(sourceFile) : statement.end;
          declarations.set(
            name,
            text.slice(statement.getStart(sourceFile), end).trim()
          );
        }
      }
    }
    enqueue(sourceFile, entry2.file, entry2.depth);
  }
  const parts = [];
  let total = 0;
  for (const name of names) {
    const declaration = declarations.get(name);
    if (declaration === void 0) {
      continue;
    }
    if (total + declaration.length > REPAIR_DECLARATIONS_MAX_CHARS) {
      const room = REPAIR_DECLARATIONS_MAX_CHARS - total;
      if (room > 0) {
        parts.push(declaration.slice(0, room));
      }
      parts.push("... (truncated)");
      break;
    }
    parts.push(declaration);
    total += declaration.length;
  }
  return parts.join("\n\n");
}
function buildPrompt(func, moduleSource, importSpecifier, testPath, sampleTest, importedTypes = "") {
  const span = sliceLines(moduleSource, func.startLine, func.endLine);
  const types = importedTypes.trim().length === 0 ? "" : `
Imported type declarations this module uses (reference these types exactly):

\`\`\`ts
${importedTypes.trim()}
\`\`\`
`;
  const sample = sampleTest === null ? "" : `
Style sample, an existing test from this repository (follow its conventions):

\`\`\`ts
${truncate(sampleTest, SAMPLE_MAX_LINES)}
\`\`\`
`;
  return [
    {
      role: "system",
      content: "You write Vitest tests for TypeScript functions. Reply with the raw TypeScript test file content only: no prose, no markdown fences."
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
${types}
${sample}
Write one Vitest test file for that function.

Hard rules:
- The file will be saved as \`${testPath}\`. Import the function from "${importSpecifier}". Never invent other imports from the module.
- Test only the public behaviour of the function. Never mock the function under test, its module, timers or the network.
- Import \`describe\`, \`it\` and \`expect\` from "vitest".
- Cover the normal cases and the error cases. The test must compile with strict TypeScript and must not depend on files outside the module.
- Output the complete TypeScript file content only.`
    }
  ];
}
function buildRepairPrompt(func, previousOutput, errors, declarations) {
  const types = declarations.trim().length === 0 ? "" : `
Declarations of the types named in the errors, from this repository:

\`\`\`ts
${declarations.trim()}
\`\`\`
`;
  return [
    {
      role: "user",
      content: `Your previous test file for \`${func.name}\` did not type-check.

Compiler output:

\`\`\`
${errors.join("\n")}
\`\`\`
${types}
Previous output:

\`\`\`ts
${previousOutput}
\`\`\`

Fix the type errors above and keep the test's behaviour. Rewrite the complete test file so it type-checks. Reply with the raw TypeScript file content only.`
    }
  ];
}
function formatDiagnostic(diagnostic) {
  const text = ts3.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  if (diagnostic.file !== void 0 && diagnostic.start !== void 0) {
    const position = diagnostic.file.getLineAndCharacterOfPosition(
      diagnostic.start
    );
    return `${diagnostic.file.fileName}(${position.line + 1},${position.character + 1}): error TS${diagnostic.code}: ${text}`;
  }
  return `error TS${diagnostic.code}: ${text}`;
}
var BASE_COMPILER_OPTIONS = {
  noEmit: true,
  strict: true,
  exactOptionalPropertyTypes: true,
  noUncheckedIndexedAccess: true,
  noImplicitOverride: true,
  target: ts3.ScriptTarget.ES2023,
  lib: ["lib.es2023.d.ts"],
  module: ts3.ModuleKind.NodeNext,
  moduleResolution: ts3.ModuleResolutionKind.NodeNext,
  skipLibCheck: true,
  forceConsistentCasingInFileNames: true
};
function projectCompilerOptions(root) {
  const configPath = join3(root, "tsconfig.json");
  if (!existsSync2(configPath)) {
    return null;
  }
  const configFile = ts3.readConfigFile(configPath, ts3.sys.readFile);
  if (configFile.error !== void 0) {
    return null;
  }
  const parsed = ts3.parseJsonConfigFileContent(
    configFile.config ?? {},
    ts3.sys,
    root
  );
  return parsed.options;
}
var MISSING_MODULE = /^Cannot find module '([^']+)'/;
function isIgnorableDiagnostic(diagnostic) {
  if (diagnostic.code !== 2307) {
    return false;
  }
  const text = ts3.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  const match = MISSING_MODULE.exec(text);
  const specifier = match?.[1] ?? "";
  return specifier.length > 0 && !specifier.startsWith(".");
}
function diagnosticsFor(rootNames, options) {
  const program = ts3.createProgram({ rootNames, options });
  return ts3.getPreEmitDiagnostics(program).filter((diagnostic) => !isIgnorableDiagnostic(diagnostic));
}
var GENERATED_TSCONFIG = "tsconfig.testgap.json";
function testProgramInputs(root, file) {
  const testFile = join3(root, file);
  const baseOptions = {
    ...BASE_COMPILER_OPTIONS,
    noEmit: true,
    skipLibCheck: true
  };
  if (projectCompilerOptions(root) === null) {
    return { rootNames: [testFile], options: baseOptions };
  }
  const testDir = join3(root, dirname2(file));
  const configPath = join3(testDir, GENERATED_TSCONFIG);
  const generated = {
    extends: toPosix3(relative2(testDir, join3(root, "tsconfig.json"))),
    compilerOptions: {
      rootDir: toPosix3(relative2(testDir, root)) || "."
    },
    files: [toPosix3(relative2(testDir, testFile))]
  };
  writeFileSync(configPath, JSON.stringify(generated));
  try {
    const configFile = ts3.readConfigFile(configPath, ts3.sys.readFile);
    const parsed = ts3.parseJsonConfigFileContent(
      configFile.config ?? {},
      ts3.sys,
      testDir
    );
    const options = {
      ...baseOptions,
      ...parsed.options,
      noEmit: true,
      skipLibCheck: true
    };
    return {
      rootNames: parsed.fileNames.length > 0 ? parsed.fileNames : [testFile],
      options
    };
  } finally {
    rmSync(configPath, { force: true });
  }
}
function typeCheck(root, file) {
  const testPath = resolve(join3(root, file));
  const programInputs = testProgramInputs(root, file);
  return diagnosticsFor(programInputs.rootNames, programInputs.options).filter(
    (diagnostic) => diagnostic.file !== void 0 && resolve(diagnostic.file.fileName) === testPath
  ).map(formatDiagnostic);
}
function readSampleTest(root, override) {
  if (override !== null && override !== void 0) {
    return readFileSync3(join3(root, override), "utf8");
  }
  const [first] = findTestFiles(root);
  if (first === void 0) {
    return null;
  }
  try {
    return readFileSync3(join3(root, first), "utf8");
  } catch {
    return null;
  }
}
var EMPTY_USAGE = {
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  totalTokens: 0
};
function addUsage(left, right) {
  return {
    promptTokens: left.promptTokens + right.promptTokens,
    completionTokens: left.completionTokens + right.completionTokens,
    reasoningTokens: left.reasoningTokens + right.reasoningTokens,
    totalTokens: left.totalTokens + right.totalTokens
  };
}
async function generateTests(root, functions, options = {}) {
  const chat = options.chat ?? chatComplete;
  const sampleTest = options.sampleTest === void 0 ? readSampleTest(root, null) : options.sampleTest;
  const generated = [];
  const failures = [];
  const testRepairs = [];
  const testPaths = resolveTestPaths(functions);
  const runStarted = Date.now();
  const models = [];
  const generationAttempts = [];
  let retryCount = 0;
  const usageByModel = {};
  let usage = { ...EMPTY_USAGE };
  for (const func of functions) {
    const testPath = testPaths.get(func.id) ?? generatedTestPath(func);
    const importSpecifier = importSpecifierFor(func, testPath);
    const budgetMs = options.functionBudgetMs ?? functionBudgetMs();
    const deadline = budgetMs > 0 ? Date.now() + budgetMs : void 0;
    let moduleSource;
    try {
      moduleSource = readFileSync3(join3(root, func.file), "utf8");
    } catch (error) {
      failures.push({
        func,
        reason: "model",
        error: `cannot read ${func.file}: ${error.message}`
      });
      continue;
    }
    const importedTypes = collectImportedTypes(root, func.file, moduleSource);
    let messages = buildPrompt(
      func,
      moduleSource,
      importSpecifier,
      testPath,
      sampleTest,
      importedTypes
    );
    let lastErrors = [];
    let done = false;
    let truncated = false;
    let modelFailed = false;
    let budgetSpent = false;
    let repairAttempted = false;
    let repaired = false;
    let repairPasses = 0;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && !done; attempt += 1) {
      if (deadline !== void 0 && Date.now() >= deadline) {
        budgetSpent = true;
        break;
      }
      if (attempt > 1) {
        repairAttempted = true;
        repairPasses = attempt - 1;
      }
      let answer;
      try {
        answer = await chat({
          messages,
          maxTokens: options.maxTokens ?? maxTokens(),
          temperature: 0,
          reasoningEffort: "low",
          ...options.model === void 0 ? {} : { model: options.model },
          ...deadline === void 0 ? {} : { deadlineMs: deadline }
        });
      } catch (error) {
        if (error instanceof LlmError) {
          if (error.usage !== void 0) {
            const reported = error.model;
            usage = addUsage(usage, error.usage);
            if (reported !== void 0) {
              if (!models.includes(reported)) {
                models.push(reported);
              }
              usageByModel[reported] = addUsage(
                usageByModel[reported] ?? EMPTY_USAGE,
                error.usage
              );
            }
          } else if (error.model !== void 0 && !models.includes(error.model)) {
            models.push(error.model);
          }
          if (error.attempts !== void 0) {
            retryCount += error.retryCount ?? 0;
            for (const attempt2 of error.attempts) {
              generationAttempts.push({
                model: attempt2.model,
                finish_reason: attempt2.finishReason,
                empty: attempt2.empty ?? false,
                tokens: attempt2.usage.totalTokens
              });
            }
          }
        }
        if (error instanceof TimeBudgetError) {
          budgetSpent = true;
          break;
        }
        modelFailed = true;
        failures.push({
          func,
          reason: "model",
          error: error.message
        });
        break;
      }
      retryCount += answer.retryCount ?? 0;
      for (const attempt2 of answer.attempts ?? []) {
        generationAttempts.push({
          model: attempt2.model,
          finish_reason: attempt2.finishReason,
          empty: attempt2.empty ?? false,
          tokens: attempt2.usage.totalTokens
        });
      }
      usage = addUsage(usage, answer.usage);
      if (!models.includes(answer.model)) {
        models.push(answer.model);
      }
      usageByModel[answer.model] = addUsage(
        usageByModel[answer.model] ?? EMPTY_USAGE,
        answer.usage
      );
      if (answer.finishReason === "length") {
        truncated = true;
        break;
      }
      const source = stripFences(answer.text);
      const absolute = join3(root, testPath);
      mkdirSync(dirname2(absolute), { recursive: true });
      writeFileSync(absolute, source.endsWith("\n") ? source : `${source}
`);
      lastErrors = typeCheck(root, testPath);
      if (lastErrors.length === 0) {
        repaired = attempt > 1;
        generated.push({
          func,
          path: testPath,
          attempts: attempt,
          repairAttempts: attempt > 1 ? 1 : 0,
          repairPasses: attempt - 1,
          repaired
        });
        done = true;
        continue;
      }
      if (attempt < MAX_ATTEMPTS) {
        if (attempt === 1) {
          const declarations = collectRepairDeclarations(
            root,
            testPath,
            source,
            lastErrors
          );
          messages = [
            ...messages,
            ...buildRepairPrompt(func, source, lastErrors, declarations)
          ];
        } else {
          messages = buildRepairPrompt(func, source, lastErrors, "");
        }
      }
    }
    testRepairs.push({
      id: func.id,
      repair_attempts: repairAttempted ? 1 : 0,
      repair_passes: repairPasses,
      repaired
    });
    if (!done) {
      rmSync(join3(root, testPath), { force: true });
      if (modelFailed) {
      } else if (budgetSpent) {
        failures.push({
          func,
          reason: "budget",
          error: `generation time budget spent (${budgetMs} ms); function skipped`
        });
      } else if (truncated) {
        failures.push({
          func,
          reason: "truncated",
          error: "response truncated: output hit the token budget even after one doubled-budget retry"
        });
      } else {
        failures.push({
          func,
          reason: "compile",
          error: lastErrors.join("\n") || "no output produced"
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
    testRepairs,
    generationAttempts,
    retryCount,
    durationMs: Date.now() - runStarted
  };
}

// src/git.ts
import { spawnSync } from "child_process";
import { mkdtempSync, rmSync as rmSync2 } from "fs";
import { tmpdir } from "os";
import { join as join4 } from "path";
var GitError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "GitError";
  }
};
function runGit(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  });
  if (result.status !== 0) {
    const message = `${result.stderr ?? ""}`.trim();
    throw new GitError(
      message.length > 0 ? message : `git ${args.join(" ")} failed`
    );
  }
  return result.stdout ?? "";
}
function trackedFileCount(root) {
  const result = spawnSync("git", ["-C", root, "ls-files"], {
    maxBuffer: 512 * 1024 * 1024
  });
  if (result.status !== 0) {
    return null;
  }
  const listed = `${result.stdout ?? ""}`.trim();
  return listed.length === 0 ? 0 : listed.split("\n").length;
}
function gitDiff(root, base, head) {
  return runGit(root, [
    "diff",
    "--no-color",
    "--src-prefix=a/",
    "--dst-prefix=b/",
    `${base}...${head}`
  ]);
}
function materializeRef(root, ref) {
  const archive = spawnSync("git", ["-C", root, "archive", ref], {
    maxBuffer: 512 * 1024 * 1024
  });
  if (archive.status !== 0) {
    const message = `${archive.stderr?.toString() ?? ""}`.trim();
    throw new GitError(
      message.length > 0 ? message : `git archive ${ref} failed`
    );
  }
  const destination = mkdtempSync(join4(tmpdir(), "testgap-ref-"));
  const extract = spawnSync("tar", ["-x", "-C", destination], {
    input: archive.stdout
  });
  if (extract.status !== 0) {
    rmSync2(destination, { recursive: true, force: true });
    throw new GitError(`could not extract ${ref} into a temporary tree`);
  }
  return destination;
}
function removeMaterialized(destination) {
  rmSync2(destination, { recursive: true, force: true });
}

// src/report.ts
import { readFileSync as readFileSync4 } from "fs";
import { join as join5 } from "path";
import { fileURLToPath } from "url";

// src/pricing.ts
var PRICE_LABEL = "Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.";
var PRICE_TABLE = {
  "accounts/fireworks/models/llama-v3p1-8b-instruct": {
    inputUsd: 0.2,
    outputUsd: 0.2
  }
};
function estimateCost(model, usage) {
  const price = PRICE_TABLE[model];
  if (price === void 0) {
    return { usd: null, price: null, label: PRICE_LABEL };
  }
  const usd = usage.promptTokens / 1e6 * price.inputUsd + usage.completionTokens / 1e6 * price.outputUsd;
  return { usd, price, label: PRICE_LABEL };
}

// src/runlog.ts
import { closeSync, fsyncSync, openSync, writeSync } from "fs";
var RunLogStream = class {
  constructor(target) {
    this.target = target;
  }
  target;
  fd = null;
  descriptor() {
    if (this.fd === null) {
      try {
        this.fd = openSync(this.target, "a");
      } catch {
        return null;
      }
    }
    return this.fd;
  }
  /** Appends one line for `value` and flushes it to disk. */
  append(value) {
    const fd = this.descriptor();
    if (fd === null) {
      return;
    }
    try {
      writeSync(fd, `${JSON.stringify(value)}
`);
      fsyncSync(fd);
    } catch {
    }
  }
  close() {
    if (this.fd !== null) {
      try {
        closeSync(this.fd);
      } catch {
      }
      this.fd = null;
    }
  }
};
function mutationScore(verdicts) {
  if (verdicts.length === 0) {
    return null;
  }
  const killed = verdicts.filter((verdict) => verdict.state === "KILLED").length;
  return Math.round(killed / verdicts.length * 1e3) / 1e3;
}
function buildRunLogEntry(source, functionsMapped) {
  const model = source.models[0] ?? (source.summary.mocked ? "mocked" : null);
  const tests = source.testRepairs.map((test) => ({
    id: test.id,
    repair_attempts: test.repair_attempts,
    repair_passes: test.repair_passes,
    repaired: test.repaired,
    runner_config_error: test.runner_config_error ?? null
  }));
  const attempts = (source.attempts ?? []).map((attempt) => ({
    model: attempt.model,
    finish_reason: attempt.finish_reason,
    empty: attempt.empty ?? false,
    tokens: attempt.tokens
  }));
  return {
    time: (/* @__PURE__ */ new Date()).toISOString(),
    model,
    tokens: source.usage.totalTokens,
    promptTokens: source.usage.promptTokens,
    completionTokens: source.usage.completionTokens,
    reasoningTokens: source.usage.reasoningTokens,
    functionsMapped,
    testsGenerated: source.summary.generated,
    passingOnHead: source.summary.passOnHead,
    mutationScore: mutationScore(source.mutantVerdicts),
    droppedTests: source.summary.dropped,
    truncated: source.truncated,
    budget_skips: source.budgetSkips ?? 0,
    baseline_failures: (source.baselineFailures ?? []).map((failure) => ({
      file: failure.file,
      output: failure.output
    })),
    skipped: (source.skipped ?? []).map((skip) => ({
      id: skip.id,
      skip_reason: skip.skip_reason
    })),
    ...source.failure === void 0 ? {} : { failure: source.failure },
    tests,
    repairAttempts: tests.reduce((sum, test) => sum + test.repair_attempts, 0),
    repairPasses: tests.reduce((sum, test) => sum + test.repair_passes, 0),
    repaired: tests.filter((test) => test.repaired).length,
    runner_config_error: tests.find((test) => test.runner_config_error !== null)?.runner_config_error ?? null,
    retry_count: source.retryCount ?? 0,
    length_stops: attempts.filter(
      (attempt) => attempt.finish_reason === "length"
    ).length,
    empty_answers: attempts.filter((attempt) => attempt.empty).length,
    attempts
  };
}
function runLogLine(entry2) {
  return JSON.stringify(entry2);
}

// src/report.ts
var REPORT_MARKER = "testgap";
var TOOL_ROOT = fileURLToPath(new URL("..", import.meta.url));
function packageVersion() {
  try {
    const parsed = JSON.parse(
      readFileSync4(join5(TOOL_ROOT, "package.json"), "utf8")
    );
    return parsed.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}
function totalCost(usageByModel) {
  const entries = Object.entries(usageByModel);
  if (entries.length === 0) {
    return null;
  }
  let total = 0;
  for (const [model, usage] of entries) {
    const estimate = estimateCost(model, usage);
    if (estimate.usd === null) {
      return null;
    }
    total += estimate.usd;
  }
  return total;
}
function buildReportData(facts) {
  const repairAttempts = facts.testRepairs.reduce(
    (sum, test) => sum + test.repair_attempts,
    0
  );
  const repairPasses = facts.testRepairs.reduce(
    (sum, test) => sum + test.repair_passes,
    0
  );
  const repaired = facts.testRepairs.filter((test) => test.repaired).length;
  return {
    summary: {
      generated: facts.generated,
      passOnHead: facts.passOnHead,
      verified: facts.verifiedTests.length,
      dropped: facts.dropped,
      failedBaseline: facts.failedBaseline,
      repairAttempts,
      repairPasses,
      repaired,
      mocked: facts.mocked
    },
    verifiedTests: facts.verifiedTests,
    droppedTests: facts.droppedTests,
    headResults: facts.headResults,
    mutantVerdicts: facts.mutantVerdicts,
    models: facts.models,
    usage: facts.usage,
    costUsd: totalCost(facts.usageByModel),
    costLabel: PRICE_LABEL,
    durationMs: facts.durationMs,
    version: packageVersion(),
    ...facts.failure === void 0 ? {} : { failure: facts.failure },
    runLog: buildRunLogEntry(
      {
        models: facts.providerModels,
        usage: facts.usage,
        summary: {
          generated: facts.generated,
          passOnHead: facts.passOnHead,
          dropped: facts.dropped,
          mocked: facts.mocked
        },
        mutantVerdicts: facts.mutantVerdicts,
        truncated: facts.truncated,
        ...facts.budgetSkips === void 0 ? {} : { budgetSkips: facts.budgetSkips },
        ...facts.baselineFailures === void 0 ? {} : { baselineFailures: facts.baselineFailures },
        testRepairs: facts.testRepairs,
        ...facts.skipped === void 0 ? {} : { skipped: facts.skipped },
        ...facts.failure === void 0 ? {} : { failure: facts.failure },
        ...facts.generationAttempts === void 0 ? {} : { attempts: facts.generationAttempts },
        ...facts.retryCount === void 0 ? {} : { retryCount: facts.retryCount }
      },
      facts.functionsMapped
    )
  };
}
function summaryLine(summary) {
  const parts = [
    `${summary.generated} generated`,
    `${summary.passOnHead} pass on head`,
    `${summary.verified} verified`,
    `${summary.dropped} dropped`
  ];
  if (summary.failedBaseline > 0) {
    parts.push(`${summary.failedBaseline} failed baseline`);
  }
  if (summary.repairAttempts > 0) {
    parts.push(`${summary.repairAttempts} repair attempted`);
    parts.push(
      `${summary.repairPasses} repair pass${summary.repairPasses === 1 ? "" : "es"}`
    );
    parts.push(`${summary.repaired} repaired`);
  }
  const line = parts.join(", ");
  return summary.mocked ? `${line} (mocked)` : line;
}
function codeFence(code) {
  return code.includes("```") ? "````" : "```";
}
function costLine(data) {
  const amount = data.costUsd === null ? "not estimated" : `$${data.costUsd.toFixed(6)}`;
  return `- estimated cost: ${amount} (${data.costLabel})`;
}
function renderMarkdown(data) {
  const lines = [];
  lines.push(`<!-- ${REPORT_MARKER} -->`);
  lines.push("");
  lines.push("### TestGap");
  lines.push("");
  lines.push(summaryLine(data.summary));
  lines.push("");
  for (const test of data.verifiedTests) {
    lines.push("<details>");
    lines.push(
      `<summary><code>${test.functionId}</code> \u2014 kept <code>${test.testFile}</code></summary>`
    );
    lines.push("");
    lines.push(
      `Caught ${test.caught.length} of ${test.mutantsTotal} mutants:`
    );
    lines.push("");
    for (const mutant of test.caught) {
      lines.push(
        `- \`${mutant.id}\` (${mutant.description}) at ${test.file}:${mutant.line}`
      );
    }
    lines.push("");
    const fence = codeFence(test.code);
    lines.push(`${fence}ts`);
    lines.push(test.code.replace(/\n$/, ""));
    lines.push(fence);
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }
  if (data.verifiedTests.length === 0) {
    lines.push("No verified tests.");
    lines.push("");
  }
  lines.push("## Dropped tests");
  lines.push("");
  if (data.droppedTests.length === 0) {
    lines.push("Nothing was dropped.");
    lines.push("");
  }
  for (const dropped of data.droppedTests) {
    const where = dropped.testFile.length > 0 ? `\`${dropped.testFile}\`` : "no file";
    lines.push(`- ${where} (\`${dropped.functionId}\`): ${dropped.reason}`);
  }
  lines.push("");
  lines.push("## Run details");
  lines.push("");
  const models = data.models.length > 0 ? data.models.map((model) => `\`${model}\``).join(", ") : "none";
  if (data.failure !== void 0) {
    lines.push(`- failure: ${data.failure}`);
  }
  lines.push(`- Model reported by the provider: ${models}`);
  lines.push(`- tokens: ${data.usage.totalTokens}`);
  if (data.runLog.length_stops > 0) {
    lines.push(`- length stops: ${data.runLog.length_stops}`);
  }
  if (data.runLog.empty_answers > 0) {
    lines.push(`- empty answers: ${data.runLog.empty_answers}`);
  }
  if (data.runLog.budget_skips > 0) {
    lines.push(`- budget skips: ${data.runLog.budget_skips}`);
  }
  if (data.summary.repairAttempts > 0) {
    lines.push(`- repair attempts: ${data.summary.repairAttempts}`);
    lines.push(`- repair passes: ${data.summary.repairPasses}`);
    lines.push(`- repaired: ${data.summary.repaired}`);
  }
  lines.push(costLine(data));
  lines.push(`- duration: ${data.durationMs} ms`);
  lines.push(`- version: ${data.version}`);
  lines.push("");
  return lines.join("\n");
}
function renderJson(data) {
  return `${JSON.stringify(
    {
      marker: REPORT_MARKER,
      summary: data.summary,
      verifiedTests: data.verifiedTests,
      droppedTests: data.droppedTests,
      headResults: data.headResults,
      mutantVerdicts: data.mutantVerdicts,
      runLog: data.runLog,
      models: data.models,
      usage: data.usage,
      costUsd: data.costUsd,
      costLabel: data.costLabel,
      durationMs: data.durationMs,
      version: data.version,
      ...data.failure === void 0 ? {} : { failure: data.failure }
    },
    null,
    2
  )}
`;
}
function renderReport(data, format) {
  return format === "json" ? renderJson(data) : renderMarkdown(data);
}

// src/deps.ts
import { existsSync as existsSync3 } from "fs";
import { createRequire } from "module";
import { basename, dirname as dirname3, join as join6 } from "path";
var require2 = createRequire(import.meta.url);
function packageRoot(name) {
  const resolved = require2.resolve(name);
  let directory = dirname3(resolved);
  while (directory !== dirname3(directory)) {
    if (existsSync3(join6(directory, "package.json"))) {
      return directory;
    }
    directory = dirname3(directory);
  }
  throw new Error(`cannot locate the ${name} package`);
}
function vitestBin() {
  return join6(packageRoot("vitest"), "vitest.mjs");
}
function modulesDirectory() {
  const parent = dirname3(packageRoot("vitest"));
  if (basename(parent) === "node_modules") {
    return parent;
  }
  const local = join6(parent, "node_modules");
  return existsSync3(local) ? local : parent;
}

// src/runner.ts
import { spawnSync as spawnSync3 } from "child_process";
import {
  cpSync,
  existsSync as existsSync5,
  mkdirSync as mkdirSync2,
  mkdtempSync as mkdtempSync3,
  readdirSync as readdirSync2,
  readFileSync as readFileSync5,
  rmSync as rmSync4,
  symlinkSync,
  writeFileSync as writeFileSync3
} from "fs";
import { tmpdir as tmpdir3 } from "os";
import { basename as basename2, dirname as dirname5, join as join8, relative as relative3, sep as sep3 } from "path";
import * as ts5 from "typescript";

// src/mutate.ts
import * as ts4 from "typescript";
var MAX_MUTANTS_PER_FUNCTION = 6;
var BINARY_FLIPS = {
  "<": ">",
  ">": "<",
  "<=": ">=",
  ">=": "<=",
  "===": "!==",
  "!==": "===",
  "==": "!=",
  "!=": "==",
  "+": "-",
  "-": "+"
};
function spanMatches(sourceFile, node, func) {
  const start = node.getStart(sourceFile);
  const end = Math.max(start, node.getEnd() - 1);
  const startLine = sourceFile.getLineAndCharacterOfPosition(start).line + 1;
  const endLine = sourceFile.getLineAndCharacterOfPosition(end).line + 1;
  return startLine === func.startLine && endLine === func.endLine;
}
function findTarget(sourceFile, func) {
  for (const statement of sourceFile.statements) {
    if (ts4.isFunctionDeclaration(statement) && statement.name?.text === func.name && spanMatches(sourceFile, statement, func)) {
      return statement;
    }
    if (ts4.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts4.isIdentifier(declaration.name) && declaration.name.text === func.name && spanMatches(sourceFile, declaration, func)) {
          return declaration;
        }
      }
    }
    if (ts4.isClassDeclaration(statement) && (statement.name?.text ?? "default") === func.className) {
      for (const member of statement.members) {
        if (ts4.isMethodDeclaration(member) && (ts4.isIdentifier(member.name) || ts4.isStringLiteral(member.name)) && member.name.text === func.name && spanMatches(sourceFile, member, func)) {
          return member;
        }
      }
    }
  }
  return null;
}
function collectSites(sourceFile, target) {
  const sites = [];
  const visit = (node) => {
    if (ts4.isBinaryExpression(node)) {
      const operator = node.operatorToken.getText(sourceFile);
      const flipped = BINARY_FLIPS[operator];
      if (flipped !== void 0) {
        sites.push({
          position: node.operatorToken.getStart(sourceFile),
          end: node.operatorToken.getEnd(),
          replacement: flipped,
          description: `flip ${operator} to ${flipped}`
        });
      }
    }
    if (node.kind === ts4.SyntaxKind.TrueKeyword || node.kind === ts4.SyntaxKind.FalseKeyword) {
      const original = node.getText(sourceFile);
      const flipped = node.kind === ts4.SyntaxKind.TrueKeyword ? "false" : "true";
      sites.push({
        position: node.getStart(sourceFile),
        end: node.getEnd(),
        replacement: flipped,
        description: `flip ${original} to ${flipped}`
      });
    }
    if (ts4.isNumericLiteral(node)) {
      const value = Number(node.text);
      if (Number.isFinite(value)) {
        sites.push({
          position: node.getStart(sourceFile),
          end: node.getEnd(),
          replacement: String(value + 1),
          description: `change ${node.text} to ${value + 1}`
        });
      }
    }
    if (ts4.isReturnStatement(node) && node.expression !== void 0 && node.expression.kind !== ts4.SyntaxKind.UndefinedKeyword) {
      sites.push({
        position: node.expression.getStart(sourceFile),
        end: node.expression.getEnd(),
        replacement: "undefined",
        description: "return undefined instead of the expression"
      });
    }
    ts4.forEachChild(node, visit);
  };
  visit(target);
  return sites.sort((a, b) => a.position - b.position);
}
function functionLikeOf(target) {
  if (ts4.isVariableDeclaration(target)) {
    const initializer = target.initializer;
    if (initializer !== void 0 && (ts4.isArrowFunction(initializer) || ts4.isFunctionExpression(initializer))) {
      return initializer;
    }
    return null;
  }
  if (ts4.isFunctionDeclaration(target) || ts4.isMethodDeclaration(target) || ts4.isFunctionExpression(target) || ts4.isArrowFunction(target)) {
    return target;
  }
  return null;
}
function isAssertionFunction(fn) {
  const type = fn.type;
  return type !== void 0 && ts4.isTypePredicateNode(type) && type.assertsModifier !== void 0;
}
function containsThrow(node) {
  if (ts4.isThrowStatement(node)) {
    return true;
  }
  let found = false;
  ts4.forEachChild(node, (child) => {
    if (!found && containsThrow(child)) {
      found = true;
    }
  });
  return found;
}
function collectAssertionSites(sourceFile, fn) {
  const body = fn.body;
  if (body === void 0) {
    return [];
  }
  const sites = [];
  const visit = (node) => {
    if (ts4.isIfStatement(node) && containsThrow(node.thenStatement)) {
      const start = node.expression.getStart(sourceFile);
      const end = node.expression.getEnd();
      const condition = node.expression.getText(sourceFile);
      sites.push({
        position: start,
        end,
        replacement: "false",
        description: "drop the assertion throw condition (never throws)"
      });
      sites.push({
        position: start,
        end,
        replacement: `!(${condition})`,
        description: "negate the assertion throw condition"
      });
    }
    ts4.forEachChild(node, visit);
  };
  visit(body);
  if (ts4.isBlock(body)) {
    const insertAt = body.getStart(sourceFile) + 1;
    sites.push({
      position: insertAt,
      end: insertAt,
      replacement: " return;",
      description: "return early without asserting"
    });
  }
  return sites;
}
function fallbackSite(sourceFile, fn) {
  const body = fn.body;
  if (body === void 0) {
    return null;
  }
  if (ts4.isBlock(body)) {
    return {
      position: body.getStart(sourceFile),
      end: body.getEnd(),
      replacement: "{}",
      description: "empty the function body"
    };
  }
  return {
    position: body.getStart(sourceFile),
    end: body.getEnd(),
    replacement: "undefined",
    description: "return undefined instead of the expression"
  };
}
function mutateFunction(source, func) {
  const sourceFile = ts4.createSourceFile(
    func.file,
    source,
    ts4.ScriptTarget.Latest,
    true,
    ts4.ScriptKind.TS
  );
  const target = findTarget(sourceFile, func);
  if (target === null) {
    return [];
  }
  const fn = functionLikeOf(target);
  let sites = collectSites(sourceFile, target);
  if (fn !== null && isAssertionFunction(fn)) {
    sites = [...sites, ...collectAssertionSites(sourceFile, fn)].sort(
      (a, b) => a.position - b.position
    );
  }
  if (sites.length === 0 && fn !== null) {
    const fallback = fallbackSite(sourceFile, fn);
    if (fallback !== null) {
      sites = [fallback];
    }
  }
  return sites.slice(0, MAX_MUTANTS_PER_FUNCTION).map((site, index) => ({
    id: `${func.id}#m${index + 1}`,
    functionId: func.id,
    description: site.description,
    line: sourceFile.getLineAndCharacterOfPosition(site.position).line + 1,
    mutatedSource: source.slice(0, site.position) + site.replacement + source.slice(site.end)
  }));
}

// src/sandbox.ts
import { spawnSync as spawnSync2 } from "child_process";
import {
  existsSync as existsSync4,
  mkdtempSync as mkdtempSync2,
  rmSync as rmSync3,
  writeFileSync as writeFileSync2
} from "fs";
import { tmpdir as tmpdir2 } from "os";
import { dirname as dirname4, join as join7 } from "path";
var HOSTS_CONTENT = "127.0.0.1 localhost\n::1 localhost\n";
var SANDBOX_GIT_CONFIG_CONTENT = "[user]\n	name = TestGap\n	email = testgap@localhost\n";
function ensureGitConfigFile() {
  const path = join7(tmpdir2(), "testgap-sandbox-gitconfig");
  if (!existsSync4(path)) {
    writeFileSync2(path, SANDBOX_GIT_CONFIG_CONTENT, { mode: 420 });
  }
  return path;
}
function ensureHostsFile() {
  const path = join7(tmpdir2(), "testgap-sandbox-hosts");
  if (!existsSync4(path)) {
    writeFileSync2(path, HOSTS_CONTENT, { mode: 420 });
  }
  return path;
}
var RUNTIME_PATHS = [
  "/usr",
  "/bin",
  "/sbin",
  "/lib",
  "/lib64",
  "/lib32",
  "/etc/ssl",
  "/etc/alternatives",
  "/etc/passwd",
  "/etc/group",
  "/etc/nsswitch.conf"
];
function bwrapInvocation(workspace, command, args, readOnly, hostsFile = ensureHostsFile()) {
  const invocation = [
    "--unshare-all",
    "--die-with-parent",
    "--new-session",
    "--clearenv"
  ];
  const seen = /* @__PURE__ */ new Set();
  for (const path of readOnly) {
    if (!existsSync4(path) || seen.has(path)) {
      continue;
    }
    seen.add(path);
    invocation.push("--ro-bind", path, path);
  }
  invocation.push("--dir", "/etc");
  invocation.push("--ro-bind", hostsFile, "/etc/hosts");
  invocation.push("--dev", "/dev", "--proc", "/proc");
  invocation.push("--bind", workspace, workspace, "--chdir", workspace);
  invocation.push("--setenv", "PATH", "/usr/local/bin:/usr/bin:/bin");
  invocation.push("--setenv", "HOME", workspace);
  invocation.push("--setenv", "TMPDIR", workspace);
  invocation.push("--setenv", "LANG", "C.UTF-8");
  invocation.push("--setenv", "TZ", "UTC");
  invocation.push("--ro-bind", ensureGitConfigFile(), "/etc/testgap-gitconfig");
  invocation.push("--setenv", "GIT_CONFIG_GLOBAL", "/etc/testgap-gitconfig");
  invocation.push(command, ...args);
  return invocation;
}
function probe(readOnly) {
  const directory = mkdtempSync2(join7(tmpdir2(), "testgap-probe-"));
  try {
    const result = spawnSync2(
      "bwrap",
      bwrapInvocation(directory, "/usr/bin/true", [], readOnly),
      { timeout: 1e4, stdio: "ignore" }
    );
    return result.status === 0;
  } finally {
    rmSync3(directory, { recursive: true, force: true });
  }
}
function detectSandbox(readOnly = []) {
  const paths = [
    ...RUNTIME_PATHS,
    dirname4(process.execPath),
    ...readOnly
  ];
  if (!probe(paths)) {
    return null;
  }
  return {
    description: "bubblewrap: all namespaces unshared, read-only runtime, workspace-only writes",
    build(workspace, command, args) {
      return {
        command: "bwrap",
        args: bwrapInvocation(workspace, command, args, paths)
      };
    }
  };
}
function sandboxEnv(workspace) {
  return {
    PATH: "/usr/local/bin:/usr/bin:/bin",
    HOME: workspace,
    TMPDIR: workspace,
    LANG: "C.UTF-8",
    TZ: "UTC",
    CI: "1",
    GIT_CONFIG_GLOBAL: ensureGitConfigFile()
  };
}

// src/runner.ts
var DEFAULT_TIMEOUT_MS = 12e4;
var EXCLUDED_DIRECTORIES = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  "dist",
  "coverage"
]);
var RUNNER_CONFIG = `import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [".testgap/**/*.testgap.test.ts"],
    environment: "node",
    // The sandbox keeps node_modules read-only; Vitest must not try to write
    // its result cache there.
    cache: false,
  },
});
`;
var IsolationError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "IsolationError";
  }
};
function toPosix4(path) {
  return path.split(sep3).join("/");
}
function statusOf(value) {
  if (value === "passed") {
    return "passed";
  }
  if (value === "skipped" || value === "pending" || value === "todo") {
    return "skipped";
  }
  return "failed";
}
function relativeFile(root, name) {
  return name === void 0 ? "" : toPosix4(relative3(root, name));
}
function parseReport(raw, root) {
  const report = JSON.parse(raw);
  const results = [];
  const collectionErrors = [];
  for (const suite of report.testResults ?? []) {
    const file = relativeFile(root, suite.name);
    const assertions = suite.assertionResults ?? [];
    const message = (suite.message ?? "").trim();
    if (assertions.length === 0) {
      if (suite.status === "failed" || message.length > 0) {
        collectionErrors.push({
          file,
          message: message.length > 0 ? message : "test file produced no results"
        });
      }
      continue;
    }
    for (const assertion of assertions) {
      results.push({
        file,
        name: assertion.fullName ?? assertion.title ?? "",
        status: statusOf(assertion.status),
        durationMs: assertion.duration ?? 0,
        failureMessages: assertion.failureMessages ?? []
      });
    }
  }
  return { results, collectionErrors };
}
var TARGET_CONFIG_NAMES = [
  "vitest.config.ts",
  "vitest.config.mts",
  "vitest.config.js",
  "vitest.config.mjs",
  "vitest.config.cjs",
  "vite.config.ts",
  "vite.config.mts",
  "vite.config.js",
  "vite.config.mjs"
];
var WRAPPER_CONFIG = "vitest.testgap.config.mts";
function configIn(directory) {
  for (const name of TARGET_CONFIG_NAMES) {
    const candidate = join8(directory, name);
    if (existsSync5(candidate)) {
      return candidate;
    }
  }
  return null;
}
function findTargetConfig(workspace) {
  const rootConfig = configIn(workspace);
  if (rootConfig !== null) {
    return rootConfig;
  }
  const packages = join8(workspace, "packages");
  if (!existsSync5(packages)) {
    return null;
  }
  for (const entry2 of readdirSync2(packages, { withFileTypes: true }).filter((candidate) => candidate.isDirectory()).map((candidate) => candidate.name).sort()) {
    const nested = configIn(join8(packages, entry2));
    if (nested !== null) {
      return nested;
    }
  }
  return null;
}
function linkSelfPackage(workspace, packageRoot2) {
  const packageJson = join8(packageRoot2, "package.json");
  if (!existsSync5(packageJson)) {
    return;
  }
  let name;
  try {
    name = JSON.parse(readFileSync5(packageJson, "utf8")).name;
  } catch {
    return;
  }
  if (typeof name !== "string" || name.length === 0) {
    return;
  }
  const roots = /* @__PURE__ */ new Set([workspace, packageRoot2]);
  for (const base of roots) {
    const nodeModules = join8(base, "node_modules");
    mkdirSync2(nodeModules, { recursive: true });
    const target = join8(nodeModules, name);
    if (existsSync5(target)) {
      continue;
    }
    mkdirSync2(dirname5(target), { recursive: true });
    try {
      symlinkSync(packageRoot2, target, "dir");
    } catch {
    }
  }
}
function writeWrapperConfig(workspace, targetConfig) {
  const relativeConfig = toPosix4(relative3(workspace, targetConfig));
  const specifier = relativeConfig.startsWith(".") ? relativeConfig : `./${relativeConfig}`;
  const content = `import { defineConfig, mergeConfig } from "vitest/config";
import target from "${specifier}";

const base = mergeConfig((target ?? {}) as Record<string, unknown>, defineConfig({}));
const mergedTest = {
  ...((base as { test?: Record<string, unknown> }).test ?? {}),
};
// A projects-style config ignores the root test.include and only collects
// its projects' files, so drop test.projects and collect the generated
// .testgap test files directly.
delete mergedTest.projects;

export default {
  ...base,
  test: {
    ...mergedTest,
    include: ["**/.testgap/**/*.testgap.test.ts"],
    environment: "node",
    cache: false,
  },
};
`;
  writeFileSync3(join8(workspace, WRAPPER_CONFIG), content);
}
function configLoadError(output) {
  const clean = output.replace(/\u001b\[[0-9;]*m/g, "");
  const lines = clean.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
  const configLine = lines.find(
    (line) => /(failed to load|error while loading|loading .*config|cannot find (module|package)|ERR_MODULE_NOT_FOUND|ERR_PACKAGE_PATH_NOT_EXPORTED|failed to resolve import)/i.test(line)
  );
  if (configLine !== void 0) {
    return `runner_config_error: ${configLine.slice(0, 500)}`;
  }
  return null;
}
var OutOfMemoryError = class extends Error {
  constructor() {
    super("out of memory, repo too large");
    this.name = "OutOfMemoryError";
  }
};
var DependencyInstallError = class extends Error {
  constructor() {
    super("dependencies could not be installed");
    this.name = "DependencyInstallError";
  }
};
function installProjectDependencies(workspace, spawn = spawnSync3) {
  if (!existsSync5(join8(workspace, "package.json"))) {
    return "no-package-json";
  }
  const env = {
    PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: workspace,
    npm_config_update_notifier: "false",
    npm_config_engine_strict: "false"
  };
  const options = {
    cwd: workspace,
    encoding: "utf8",
    timeout: 3e5,
    env
  };
  let install = spawn(
    "npm",
    ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--engine-strict=false"],
    options
  );
  if (install.status !== 0) {
    install = spawn(
      "npm",
      [
        "install",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--engine-strict=false"
      ],
      options
    );
  }
  if (install.status !== 0) {
    return "failed";
  }
  return "installed";
}
function linkToolPackages(nodeModules) {
  for (const name of ["vitest", "typescript"]) {
    const target = join8(modulesDirectory(), name);
    if (!existsSync5(target)) {
      continue;
    }
    const existing = join8(nodeModules, name);
    if (existsSync5(existing)) {
      continue;
    }
    symlinkSync(target, existing, "dir");
  }
}
function workspaceVitestBin(workspace, targetConfig = null) {
  const candidates = [];
  if (targetConfig !== null) {
    const packageRoot2 = dirname5(targetConfig);
    if (packageRoot2 !== workspace) {
      candidates.push(join8(packageRoot2, "node_modules", ".bin", "vitest"));
    }
  }
  candidates.push(join8(workspace, "node_modules", ".bin", "vitest"));
  for (const candidate of candidates) {
    if (existsSync5(candidate)) {
      return candidate;
    }
  }
  return vitestBin();
}
function createWorkspace(root, spawn = spawnSync3) {
  const modules = modulesDirectory();
  if (!existsSync5(modules)) {
    throw new Error("vitest is not installed for this package");
  }
  const workspace = mkdtempSync3(join8(tmpdir3(), "testgap-run-"));
  cpSync(root, workspace, {
    recursive: true,
    filter: (source) => !EXCLUDED_DIRECTORIES.has(basename2(source))
  });
  const nodeModules = join8(workspace, "node_modules");
  if (!existsSync5(nodeModules)) {
    mkdirSync2(nodeModules, { recursive: true });
  }
  if (installProjectDependencies(workspace, spawn) === "failed") {
    rmSync4(workspace, { recursive: true, force: true });
    throw new DependencyInstallError();
  }
  linkToolPackages(nodeModules);
  const targetConfig = findTargetConfig(workspace);
  if (targetConfig !== null) {
    linkSelfPackage(workspace, dirname5(targetConfig));
    writeWrapperConfig(workspace, targetConfig);
  } else {
    writeFileSync3(join8(workspace, "vitest.runner.config.ts"), RUNNER_CONFIG);
  }
  return workspace;
}
function removeWorkspace(workspace) {
  rmSync4(workspace, { recursive: true, force: true });
}
function runInWorkspace(workspace, files, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const targetConfig = findTargetConfig(workspace);
  const bin = workspaceVitestBin(workspace, targetConfig);
  if (!existsSync5(bin)) {
    throw new Error("vitest is not installed for this package");
  }
  const sandbox = options.sandbox ?? null;
  if (sandbox === null && options.allowUnsandboxed !== true) {
    throw new IsolationError(
      "no isolation mechanism is available; refusing to run untrusted tests"
    );
  }
  const configFile = targetConfig === null ? "vitest.runner.config.ts" : WRAPPER_CONFIG;
  const reportFile = "vitest-report.json";
  const vitestArgs = [
    bin,
    "run",
    "--root",
    workspace,
    "--config",
    configFile,
    "--reporter=default",
    "--reporter=json",
    "--outputFile",
    reportFile,
    ...files
  ];
  const boundedArgs = [`--max-old-space-size=${maxOldSpaceMb()}`, ...vitestArgs];
  const invocation = sandbox === null ? { command: process.execPath, args: boundedArgs } : sandbox.build(workspace, process.execPath, boundedArgs);
  const result = spawnSync3(invocation.command, invocation.args, {
    cwd: workspace,
    env: sandboxEnv(workspace),
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024
  });
  const timedOut = result.error?.code === "ETIMEDOUT";
  const reportPath = join8(workspace, reportFile);
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  if (!timedOut && result.status !== 0 && (result.status === 134 || /JavaScript heap out of memory|Reached heap limit/.test(output))) {
    throw new OutOfMemoryError();
  }
  let results = [];
  let collectionErrors = [];
  let runnerConfigError = null;
  if (!existsSync5(reportPath) && !timedOut && targetConfig !== null && result.status !== 0) {
    runnerConfigError = configLoadError(output);
  }
  if (runnerConfigError === null && existsSync5(reportPath)) {
    try {
      const parsed = parseReport(readFileSync5(reportPath, "utf8"), workspace);
      results = parsed.results;
      collectionErrors = parsed.collectionErrors;
    } catch {
      collectionErrors = [
        {
          file: "",
          message: `could not parse the Vitest report: ${output.slice(-2e3)}`
        }
      ];
    }
  } else if (runnerConfigError === null && !timedOut && result.status !== 0) {
    collectionErrors = [
      {
        file: "",
        message: `vitest exited with status ${result.status ?? "unknown"} without a report: ${output.slice(-2e3)}`
      }
    ];
  }
  const passed = results.filter((entry2) => entry2.status === "passed").length;
  const failed = results.filter((entry2) => entry2.status === "failed").length;
  const skipped = results.filter((entry2) => entry2.status === "skipped").length;
  const ok = !timedOut && result.status === 0 && failed === 0 && collectionErrors.length === 0 && runnerConfigError === null;
  return {
    results,
    passed,
    failed,
    skipped,
    collectionErrors,
    exitCode: result.status,
    timedOut,
    output,
    ok,
    runnerConfigError
  };
}
var BASELINE_OUTPUT_LINES = 40;
function baselineOutputExcerpt(output) {
  const clean = output.replace(/\u001b\[[0-9;]*m/g, "");
  return clean.split(/\r?\n/).slice(0, BASELINE_OUTPUT_LINES).join("\n");
}
function pruneFailingTests(source, failingNames) {
  const failing = new Set(failingNames);
  const sourceFile = ts5.createSourceFile(
    "testgap.test.ts",
    source,
    ts5.ScriptTarget.Latest,
    true,
    ts5.ScriptKind.TS
  );
  const removals = [];
  const removed = [];
  const callName = (node) => {
    if (ts5.isIdentifier(node)) {
      return node.text;
    }
    if (ts5.isPropertyAccessExpression(node) && ts5.isIdentifier(node.expression)) {
      return `${node.expression.text}.${node.name.text}`;
    }
    return null;
  };
  const literalText = (node) => {
    if (node === void 0) {
      return null;
    }
    if (ts5.isStringLiteral(node) || ts5.isNoSubstitutionTemplateLiteral(node)) {
      return node.text;
    }
    return null;
  };
  const visitStatements = (statements, describeTitles) => {
    for (const statement of statements) {
      if (!ts5.isExpressionStatement(statement)) {
        continue;
      }
      const call = statement.expression;
      if (!ts5.isCallExpression(call)) {
        continue;
      }
      const name = callName(call.expression);
      if (name === null) {
        continue;
      }
      const title = literalText(call.arguments[0]);
      if (title === null) {
        continue;
      }
      const fullName = [...describeTitles, title].join(" > ");
      if (name === "it" || name === "test") {
        if (failing.has(fullName)) {
          removals.push({
            start: statement.getFullStart(),
            end: statement.getEnd()
          });
          removed.push(fullName);
        }
      } else if (name === "describe") {
        const body = call.arguments[1];
        if (body !== void 0 && (ts5.isArrowFunction(body) || ts5.isFunctionExpression(body)) && ts5.isBlock(body.body)) {
          visitStatements(body.body.statements, [...describeTitles, title]);
        }
      }
    }
  };
  visitStatements(sourceFile.statements, []);
  if (removals.length === 0) {
    return { source, removed: [] };
  }
  let updated = source;
  for (const range of removals.sort((left, right) => right.start - left.start)) {
    updated = updated.slice(0, range.start) + updated.slice(range.end);
  }
  return { source: updated, removed };
}
function verifyInWorkspace(workspace, entries, options = {}) {
  const outcomes = [];
  for (const entry2 of entries) {
    const modulePath = join8(workspace, entry2.func.file);
    const original = readFileSync5(modulePath, "utf8");
    let baseline = runInWorkspace(workspace, [entry2.testFile], options);
    if (baseline.runnerConfigError !== null) {
      outcomes.push({
        functionId: entry2.func.id,
        testFile: entry2.testFile,
        baselinePassed: false,
        mutants: [],
        killed: [],
        survived: [],
        verified: false,
        errors: [],
        runnerConfigError: baseline.runnerConfigError
      });
      continue;
    }
    const originalOutput = baseline.output;
    let pruned = [];
    const initiallyPassed = baseline.ok && baseline.passed > 0 && baseline.failed === 0;
    if (!initiallyPassed && baseline.failed > 0) {
      const failingNames = baseline.results.filter((result2) => result2.status === "failed").map((result2) => result2.name);
      const testPath = join8(workspace, entry2.testFile);
      const result = pruneFailingTests(readFileSync5(testPath, "utf8"), failingNames);
      if (result.removed.length > 0) {
        writeFileSync3(testPath, result.source);
        pruned = result.removed;
        baseline = runInWorkspace(workspace, [entry2.testFile], options);
        if (baseline.runnerConfigError !== null) {
          outcomes.push({
            functionId: entry2.func.id,
            testFile: entry2.testFile,
            baselinePassed: false,
            ...pruned.length > 0 ? { pruned } : {},
            mutants: [],
            killed: [],
            survived: [],
            verified: false,
            errors: [],
            runnerConfigError: baseline.runnerConfigError
          });
          continue;
        }
      }
    }
    const baselinePassed = baseline.ok && baseline.passed > 0 && baseline.failed === 0;
    if (!baselinePassed) {
      outcomes.push({
        functionId: entry2.func.id,
        testFile: entry2.testFile,
        baselinePassed: false,
        ...pruned.length > 0 ? { pruned } : {},
        baselineOutput: baselineOutputExcerpt(originalOutput),
        mutants: [],
        killed: [],
        survived: [],
        verified: false,
        errors: baseline.collectionErrors.map((failure) => failure.message),
        runnerConfigError: null
      });
      continue;
    }
    const mutants = mutateFunction(original, entry2.func);
    const killed = [];
    const survived = [];
    const errors = [];
    for (const mutant of mutants) {
      writeFileSync3(modulePath, mutant.mutatedSource);
      try {
        const report = runInWorkspace(workspace, [entry2.testFile], options);
        if (report.failed > 0) {
          killed.push(mutant.id);
        } else if (!report.ok) {
          const message = report.collectionErrors[0]?.message ?? (report.timedOut ? "run timed out" : "mutant run failed");
          errors.push(`${mutant.id}: ${message}`);
        } else {
          survived.push(mutant.id);
        }
      } finally {
        writeFileSync3(modulePath, original);
      }
    }
    outcomes.push({
      functionId: entry2.func.id,
      testFile: entry2.testFile,
      baselinePassed: true,
      ...pruned.length > 0 ? { pruned } : {},
      mutants,
      killed,
      survived,
      verified: killed.length > 0,
      errors,
      runnerConfigError: null
    });
  }
  return outcomes;
}

// src/cli.ts
var USAGE = "usage: testgap <functions|analyze|generate|run|ping> [options]";
var HELP = `${USAGE}

Commands:
  run         diff base...head, generate tests for changed-but-untested
              functions, run them on head and keep only bug-catching tests
  generate    write a Vitest file per changed-but-untested function
  analyze     print how many changed functions are untested
  functions   print the changed functions as JSON
  ping        send one tiny completion and print model, tokens, duration

Options:
  --base <ref>          base of the diff (default origin/main; run only)
  --head <ref>          head of the diff (default HEAD; run only)
  --max-functions <n>   analyse at most n untested functions
  --diff <file>         use a saved unified diff instead of git
  --root <dir>          repository directory (default .)
  --mock <file>         answer model requests from a canned JSON file
  --format <md|json>    render a report instead of the line output (run)
  --out <path>          write the report to a file (requires --format)
  --model <id>          model id override
  --max-tokens <n>      generation token budget (default 8192; also TESTGAP_MAX_TOKENS)
  --base-url <url>      API base URL override
  --no-mutate           skip the mutation stage (run)
  --help                show this help

Model requests go to the OpenAI-compatible Fireworks chat completions API.
The key is read only from FIREWORKS_API_KEY.`;
function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (command === void 0) {
    throw new Error(USAGE);
  }
  let diff = null;
  let root = ".";
  let base = null;
  let head = null;
  let maxFunctions = null;
  let mock = null;
  let baseUrl = null;
  let model = null;
  let maxTokensValue = null;
  let noMutate = false;
  let format = null;
  let out = null;
  const valueOf = (index, flag) => {
    const value = rest[index + 1];
    if (value === void 0) {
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
    } else if (arg === "--base") {
      base = valueOf(index, "--base");
      index += 1;
    } else if (arg === "--head") {
      head = valueOf(index, "--head");
      index += 1;
    } else if (arg === "--max-functions") {
      const value = Number(valueOf(index, "--max-functions"));
      if (!Number.isInteger(value) || value < 0) {
        throw new Error("--max-functions must be a non-negative integer");
      }
      maxFunctions = value;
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
    } else if (arg === "--max-tokens") {
      const value = Number(valueOf(index, "--max-tokens"));
      if (!Number.isInteger(value) || value <= 0) {
        throw new Error("--max-tokens must be a positive integer");
      }
      maxTokensValue = value;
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
    options: {
      diff,
      root,
      base,
      head,
      maxFunctions,
      mock,
      baseUrl,
      model,
      maxTokens: maxTokensValue,
      noMutate,
      format,
      out
    }
  };
}
function loadMockResponses(path) {
  const parsed = JSON.parse(readFileSync6(resolve2(path), "utf8"));
  let responses;
  if (Array.isArray(parsed)) {
    responses = parsed;
  } else if (parsed !== null && typeof parsed === "object") {
    const nested = parsed.responses;
    responses = Array.isArray(nested) ? nested : [parsed];
  } else {
    responses = [parsed];
  }
  if (responses.length === 0) {
    throw new Error(`mock fixture ${path} contains no responses`);
  }
  return responses;
}
function makeMockFetch(responses) {
  let index = 0;
  const impl = async () => {
    const body = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  return impl;
}
async function scriptedChat(path) {
  const loaded = await import(pathToFileURL(resolve2(path)).href);
  const respond = loaded.default;
  if (typeof respond !== "function") {
    throw new Error("a scripted mock module must default-export a function");
  }
  return async (options) => {
    const prompt = options.messages[options.messages.length - 1]?.content ?? "";
    return {
      text: respond(prompt),
      model: "scripted-mock",
      usage: { promptTokens: 0, completionTokens: 0, reasoningTokens: 0, totalTokens: 0 },
      ms: 0,
      finishReason: "stop",
      retryCount: 0,
      attempts: [
        {
          model: "scripted-mock",
          finishReason: "stop",
          empty: false,
          usage: { promptTokens: 0, completionTokens: 0, reasoningTokens: 0, totalTokens: 0 }
        }
      ]
    };
  };
}
async function makeChat(options) {
  if (options.mock === null) {
    return { chat: void 0, mocked: false };
  }
  if (/\.(mjs|cjs)$/.test(options.mock)) {
    return { chat: await scriptedChat(options.mock), mocked: true };
  }
  const fetchImpl = makeMockFetch(loadMockResponses(options.mock));
  return {
    chat: async (opts) => chatComplete({ ...opts, fetchImpl, apiKey: "mocked-no-network" }),
    mocked: true
  };
}
async function runPing(options) {
  if (!hasApiKey()) {
    process.stderr.write("FIREWORKS_API_KEY not set\n");
    return 2;
  }
  let fetchImpl;
  let mocked = false;
  if (options.mock !== null) {
    mocked = true;
    fetchImpl = makeMockFetch(loadMockResponses(options.mock));
  }
  const pingModel = options.model ?? explicitModel();
  if (!mocked && pingModel === null) {
    process.stderr.write(
      'no model configured: pass --model <id> or set TESTGAP_MODEL (use "auto" to let the route choose)\n'
    );
    return 2;
  }
  try {
    const result = await chatComplete({
      messages: [{ role: "user", content: "Reply with the single word: pong." }],
      maxTokens: 16,
      ...fetchImpl === void 0 ? {} : { fetchImpl },
      ...options.baseUrl === null ? {} : { baseUrl: options.baseUrl },
      ...pingModel === null ? {} : { model: pingModel }
    });
    const suffix = mocked ? " (mocked)" : "";
    process.stdout.write(
      `model=${result.model} tokens=${result.usage.totalTokens} ms=${result.ms}${suffix}
`
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}
`);
    return error instanceof LlmError ? 1 : 2;
  }
}
async function main(argv) {
  if (argv.includes("--help") || argv[0] === "help") {
    process.stdout.write(`${HELP}
`);
    return 0;
  }
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${error.message}
`);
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
  if (command !== "functions" && command !== "analyze" && command !== "generate" && command !== "run") {
    process.stderr.write(`unknown command: ${command}
`);
    return 2;
  }
  const root = resolve2(options.root);
  let diffText;
  let analysisRoot = root;
  let materialized = null;
  try {
    if (options.diff !== null) {
      diffText = readFileSync6(resolve2(options.diff), "utf8");
    } else if (command === "run") {
      const base = options.base ?? "origin/main";
      const head = options.head ?? "HEAD";
      try {
        diffText = gitDiff(root, base, head);
        materialized = materializeRef(root, head);
        analysisRoot = materialized;
      } catch (error) {
        process.stderr.write(`${error.message}
`);
        return 2;
      }
    } else {
      process.stderr.write("missing --diff <file>\n");
      return 2;
    }
    return await runCommand(
      command,
      options,
      analysisRoot,
      diffText
    );
  } finally {
    if (materialized !== null) {
      removeMaterialized(materialized);
    }
  }
}
function emitRunFailure(input) {
  const data = buildReportData({
    generated: 0,
    passOnHead: 0,
    functionsMapped: input.functionsMapped,
    verifiedTests: [],
    dropped: 0,
    failedBaseline: 0,
    droppedTests: [],
    mocked: input.mocked,
    models: [],
    providerModels: [],
    truncated: 0,
    usageByModel: {},
    testRepairs: [],
    ...input.skipped === void 0 ? {} : { skipped: input.skipped },
    failure: input.failure,
    usage: {
      promptTokens: 0,
      completionTokens: 0,
      reasoningTokens: 0,
      totalTokens: 0
    },
    durationMs: input.durationMs,
    headResults: [],
    mutantVerdicts: []
  });
  process.stderr.write(`${input.failure}
`);
  if (input.format === null) {
    process.stdout.write(`${summaryLine(data.summary)}
`);
    process.stdout.write(`${runLogLine(data.runLog)}
`);
  } else {
    const text = renderReport(data, input.format);
    if (input.out === null) {
      process.stdout.write(text.endsWith("\n") ? text : `${text}
`);
    } else {
      writeFileSync4(resolve2(input.out), text);
    }
  }
  input.runLog?.append(data.runLog);
  input.runLog?.close();
  return 1;
}
async function runCommand(command, options, root, diffText) {
  const runLogTarget = process.env["TESTGAP_RUN_LOG"];
  const runLog = runLogTarget !== void 0 && runLogTarget.length > 0 ? new RunLogStream(runLogTarget) : null;
  if (command === "run") {
    runLog?.append({
      event: "start",
      time: (/* @__PURE__ */ new Date()).toISOString(),
      command: "run"
    });
  }
  const trackedFiles = trackedFileCount(root);
  const trackedLimit = maxTrackedFiles();
  if (trackedFiles !== null && trackedFiles > trackedLimit) {
    return emitRunFailure({
      failure: `out of memory, repo too large: ${trackedFiles} tracked files (limit ${trackedLimit})`,
      functionsMapped: 0,
      mocked: options.mock !== null,
      format: options.format,
      out: options.out,
      runLog,
      durationMs: 0
    });
  }
  const functions = changedFunctions(root, parseUnifiedDiff(diffText));
  if (command === "functions") {
    process.stdout.write(`${JSON.stringify(functions, null, 2)}
`);
    return 0;
  }
  const usage = analyzeUsage(root, functions);
  const testedIds = new Set(
    usage.filter((entry2) => entry2.tested).map((entry2) => entry2.function.id)
  );
  const moduleSources = /* @__PURE__ */ new Map();
  const privatePlan = /* @__PURE__ */ new Map();
  for (const entry2 of usage) {
    const func = entry2.function;
    if (entry2.tested || func.exported !== false) {
      continue;
    }
    let source = moduleSources.get(func.file);
    if (source === void 0) {
      try {
        source = readFileSync6(join9(root, func.file), "utf8");
      } catch {
        source = "";
      }
      moduleSources.set(func.file, source);
    }
    if (source.length === 0) {
      continue;
    }
    const caller = exportedCallerOf(source, func);
    if (caller !== null) {
      privatePlan.set(func.id, {
        caller,
        callerTested: testedIds.has(caller.id)
      });
    }
  }
  const targetList = usage.filter((entry2) => !entry2.tested && entry2.function.exported !== false).map((entry2) => entry2.function);
  for (const plan of privatePlan.values()) {
    if (!plan.callerTested) {
      targetList.push(plan.caller);
    }
  }
  const allTargets = [
    ...new Map(targetList.map((func) => [func.id, func])).values()
  ];
  const targets = options.maxFunctions === null ? allTargets : allTargets.slice(0, options.maxFunctions);
  const targetIds = new Set(targets.map((func) => func.id));
  const skipped = usage.filter((entry2) => {
    if (targetIds.has(entry2.function.id)) {
      return false;
    }
    const plan = privatePlan.get(entry2.function.id);
    return plan === void 0 || plan.callerTested || !targetIds.has(plan.caller.id);
  }).map((entry2) => {
    const plan = privatePlan.get(entry2.function.id);
    const skip_reason = entry2.function.exported === false ? plan === void 0 ? "private" : plan.callerTested ? "tested" : "max-functions" : entry2.tested ? "tested" : "max-functions";
    return { id: entry2.function.id, skip_reason };
  });
  if (command !== "functions" && command !== "analyze") {
    if (options.format === null || command === "generate") {
      for (const skip of skipped) {
        process.stdout.write(`skipped ${skip.id} (${skip.skip_reason})
`);
      }
      for (const [privateId, plan] of privatePlan) {
        if (!plan.callerTested && targetIds.has(plan.caller.id)) {
          process.stdout.write(
            `testing ${privateId} through exported caller ${plan.caller.id}
`
          );
        }
      }
    }
  }
  const { chat, mocked } = await makeChat(options);
  const live = !mocked;
  const explicit = options.model ?? explicitModel();
  if (live && explicit === null) {
    process.stderr.write(
      'no model configured: pass --model <id> or set TESTGAP_MODEL (use "auto" to let the route choose)\n'
    );
    return 2;
  }
  if (live && explicit === "auto") {
    try {
      const probe2 = await probeModel({
        model: "auto",
        ...options.baseUrl === null ? {} : { baseUrl: options.baseUrl }
      });
      process.stderr.write(
        `model probe ok: provider reported ${probe2.model}
`
      );
    } catch (error) {
      const status = error instanceof LlmError ? error.status : null;
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(
        `model probe for "auto" failed: ${status !== null ? `HTTP ${status}` : message}
`
      );
      return 1;
    }
  }
  const loggedChat = chat === void 0 ? void 0 : async (chatOptions) => {
    try {
      const answer = await chat(chatOptions);
      if (command === "run") {
        runLog?.append({
          event: "attempt",
          time: (/* @__PURE__ */ new Date()).toISOString(),
          model: answer.model,
          tokens: answer.usage.totalTokens,
          finish_reason: answer.finishReason
        });
      }
      return answer;
    } catch (error) {
      if (command === "run") {
        runLog?.append({
          event: "attempt",
          time: (/* @__PURE__ */ new Date()).toISOString(),
          error: error.message.slice(0, 200)
        });
      }
      throw error;
    }
  };
  const generateOptions = {
    ...loggedChat === void 0 ? {} : { chat: loggedChat },
    ...explicit === null ? {} : { model: explicit },
    ...options.maxTokens === null ? {} : { maxTokens: options.maxTokens }
  };
  if (command === "generate") {
    const report = await generateTests(root, targets, generateOptions);
    for (const entry2 of report.generated) {
      process.stdout.write(
        `wrote ${entry2.path} (${entry2.func.name}, attempt ${entry2.attempts})
`
      );
    }
    for (const failure of report.failures) {
      process.stderr.write(
        `failed ${failure.func.id} [${failure.reason}]: ${failure.error}
`
      );
    }
    const suffix = mocked ? " (mocked)" : "";
    process.stdout.write(
      `${report.generated.length} generated, ${report.failures.length} failed${suffix}
`
    );
    return report.failures.length === 0 ? 0 : 1;
  }
  if (command === "run") {
    const runStarted = Date.now();
    const toolRoot = dirname6(dirname6(fileURLToPath2(import.meta.url)));
    const readOnly = [toolRoot];
    try {
      readOnly.push(modulesDirectory());
    } catch {
    }
    const sandbox = detectSandbox(readOnly);
    const allowUnsandboxed = process.env["TESTGAP_ALLOW_UNSANDBOXED_TESTS"] === "1";
    if (sandbox === null && !allowUnsandboxed) {
      process.stderr.write(
        "test isolation is unavailable (no working bubblewrap); refusing to run untrusted tests\n"
      );
      return 2;
    }
    if (targets.length === 0 && options.format === null) {
      process.stdout.write("nothing to add\n");
    }
    runLog?.append({
      event: "start",
      time: (/* @__PURE__ */ new Date()).toISOString(),
      command: "run",
      phase: "workspace",
      functionsMapped: functions.length,
      targets: targets.length
    });
    const runOptions = { sandbox, allowUnsandboxed };
    let workspace;
    try {
      workspace = createWorkspace(root);
    } catch (error) {
      if (!(error instanceof DependencyInstallError)) {
        throw error;
      }
      return emitRunFailure({
        failure: error.message,
        functionsMapped: functions.length,
        mocked,
        format: options.format,
        out: options.out,
        runLog,
        durationMs: Date.now() - runStarted,
        skipped
      });
    }
    try {
      const human = options.format === null;
      const report = await generateTests(workspace, targets, generateOptions);
      if (human) {
        for (const entry2 of report.generated) {
          process.stdout.write(
            `wrote ${entry2.path} (${entry2.func.name}, attempt ${entry2.attempts})
`
          );
        }
      }
      for (const failure of report.failures) {
        runLog?.append({
          event: "result",
          time: (/* @__PURE__ */ new Date()).toISOString(),
          function: failure.func.id,
          outcome: "generation failed",
          reason: failure.reason
        });
        process.stderr.write(
          `failed ${failure.func.id} [${failure.reason}]: ${failure.error}
`
        );
      }
      const files = report.generated.map((entry2) => entry2.path);
      const runReport = files.length > 0 ? runInWorkspace(workspace, files, runOptions) : {
        results: [],
        passed: 0,
        failed: 0,
        skipped: 0,
        collectionErrors: [],
        exitCode: 0,
        timedOut: false,
        output: "",
        ok: true,
        runnerConfigError: null
      };
      for (const test of runReport.results) {
        runLog?.append({
          event: "result",
          time: (/* @__PURE__ */ new Date()).toISOString(),
          file: test.file,
          name: test.name,
          status: test.status
        });
        if (human) {
          process.stdout.write(
            `${test.status.toUpperCase()} ${test.file} > ${test.name} (${Math.round(test.durationMs)}ms)
`
          );
        }
        for (const message of test.failureMessages) {
          process.stderr.write(`${message}
`);
        }
      }
      for (const failure of runReport.collectionErrors) {
        process.stderr.write(
          `ERROR ${failure.file.length > 0 ? failure.file : "vitest"}: ${failure.message}
`
        );
      }
      if (runReport.timedOut) {
        process.stderr.write("vitest run timed out\n");
      }
      let verified = 0;
      let dropped = 0;
      let failedBaseline = 0;
      let runnerConfigErrors = 0;
      const runnerConfigByTest = /* @__PURE__ */ new Map();
      const verifiedTests = [];
      const droppedTests = [];
      for (const failure of report.failures) {
        droppedTests.push({
          functionId: failure.func.id,
          testFile: "",
          reason: failure.reason === "truncated" ? `truncated: ${failure.error.slice(0, 300)}` : `generation failed (${failure.reason}): ${failure.error.slice(0, 300)}`
        });
      }
      const truncated = report.failures.filter(
        (failure) => failure.reason === "truncated"
      ).length;
      const budgetSkips = report.failures.filter(
        (failure) => failure.reason === "budget"
      ).length;
      const mutantVerdicts = [];
      const baselineFailures = [];
      if (!options.noMutate && report.generated.length > 0) {
        const entries = report.generated.map((entry2) => ({
          func: entry2.func,
          testFile: entry2.path
        }));
        const funcByTest = new Map(
          entries.map((entry2) => [entry2.testFile, entry2.func])
        );
        const outcomes = verifyInWorkspace(workspace, entries, runOptions);
        for (const outcome of outcomes) {
          runLog?.append({
            event: "result",
            time: (/* @__PURE__ */ new Date()).toISOString(),
            function: outcome.functionId,
            file: outcome.testFile,
            outcome: outcome.runnerConfigError !== null ? "runner config error" : !outcome.baselinePassed ? "failed baseline" : outcome.verified ? "verified" : outcome.mutants.length === 0 ? "dropped: no mutants" : "dropped: survived mutants"
          });
          if (outcome.pruned !== void 0 && outcome.pruned.length > 0) {
            runLog?.append({
              event: "pruned",
              time: (/* @__PURE__ */ new Date()).toISOString(),
              function: outcome.functionId,
              file: outcome.testFile,
              removed: outcome.pruned
            });
          }
          if (outcome.runnerConfigError === null && !outcome.baselinePassed) {
            const output = outcome.baselineOutput ?? "";
            baselineFailures.push({ file: outcome.testFile, output });
            runLog?.append({
              event: "baseline",
              time: (/* @__PURE__ */ new Date()).toISOString(),
              function: outcome.functionId,
              file: outcome.testFile,
              output
            });
          }
          for (const mutant of outcome.mutants) {
            mutantVerdicts.push({
              mutantId: mutant.id,
              description: mutant.description,
              state: outcome.killed.includes(mutant.id) ? "KILLED" : outcome.survived.includes(mutant.id) ? "SURVIVED" : "ERROR",
              line: mutant.line
            });
          }
          const describe = (id) => {
            const mutant = outcome.mutants.find(
              (candidate) => candidate.id === id
            );
            return {
              id,
              description: mutant?.description ?? "",
              line: mutant?.line ?? 0
            };
          };
          for (const mutant of outcome.mutants) {
            const state = outcome.killed.includes(mutant.id) ? "KILLED" : outcome.survived.includes(mutant.id) ? "SURVIVED" : "ERROR";
            if (human) {
              process.stdout.write(
                `MUTANT ${state} ${mutant.id} (${mutant.description})
`
              );
            }
          }
          for (const error of outcome.errors) {
            process.stderr.write(`ERROR mutant ${error}
`);
          }
          if (outcome.runnerConfigError !== null) {
            runnerConfigErrors += 1;
            runnerConfigByTest.set(outcome.testFile, outcome.runnerConfigError);
            droppedTests.push({
              functionId: outcome.functionId,
              testFile: outcome.testFile,
              reason: `runner config error: ${outcome.runnerConfigError}`
            });
            process.stderr.write(
              `ERROR runner config ${outcome.testFile}: ${outcome.runnerConfigError}
`
            );
            rmSync5(join9(workspace, outcome.testFile), { force: true });
          } else if (!outcome.baselinePassed) {
            failedBaseline += 1;
            droppedTests.push({
              functionId: outcome.functionId,
              testFile: outcome.testFile,
              reason: "failed on the unchanged head"
            });
            process.stderr.write(
              `ERROR baseline ${outcome.testFile}: failed on the unchanged head, not verified
`
            );
            rmSync5(join9(workspace, outcome.testFile), { force: true });
          } else if (outcome.verified) {
            verified += 1;
            verifiedTests.push({
              functionId: outcome.functionId,
              file: funcByTest.get(outcome.testFile)?.file ?? "",
              testFile: outcome.testFile,
              code: readFileSync6(join9(workspace, outcome.testFile), "utf8"),
              caught: outcome.killed.map(describe),
              mutantsTotal: outcome.mutants.length
            });
          } else {
            dropped += 1;
            droppedTests.push({
              functionId: outcome.functionId,
              testFile: outcome.testFile,
              reason: outcome.mutants.length === 0 ? "no mutants could be generated" : `passed all ${outcome.mutants.length} mutants`
            });
            rmSync5(join9(workspace, outcome.testFile), { force: true });
          }
        }
      }
      const data = buildReportData({
        generated: report.generated.length,
        passOnHead: runReport.passed,
        functionsMapped: functions.length,
        verifiedTests,
        dropped,
        failedBaseline,
        droppedTests,
        mocked,
        models: report.models,
        providerModels: report.models,
        truncated,
        budgetSkips,
        baselineFailures,
        usageByModel: report.models.length > 0 ? report.usageByModel : {},
        testRepairs: report.testRepairs.map((test) => ({
          ...test,
          runner_config_error: runnerConfigByTest.get(test.id) ?? null
        })),
        skipped,
        generationAttempts: report.generationAttempts,
        retryCount: report.retryCount,
        usage: report.usage,
        durationMs: Date.now() - runStarted,
        headResults: runReport.results.map((test) => ({
          file: test.file,
          name: test.name,
          status: test.status,
          durationMs: test.durationMs
        })),
        mutantVerdicts
      });
      if (options.format === null) {
        const suffix = mocked ? " (mocked)" : "";
        const headSummary = `${report.generated.length} generated, ${runReport.passed} pass on head`;
        const repairAttempts = report.testRepairs.reduce(
          (count, test) => count + test.repair_attempts,
          0
        );
        const repairPasses = report.testRepairs.reduce(
          (count, test) => count + test.repair_passes,
          0
        );
        const repaired = report.testRepairs.filter((test) => test.repaired).length;
        const repairSummary = repairAttempts > 0 ? `, ${repairAttempts} repair attempted, ${repairPasses} repair pass${repairPasses === 1 ? "" : "es"}, ${repaired} repaired` : "";
        const baselineSummary = failedBaseline > 0 ? `, ${failedBaseline} failed baseline` : "";
        process.stdout.write(
          options.noMutate ? `${headSummary}${repairSummary}${suffix}
` : `${headSummary}, ${verified} verified, ${dropped} dropped${repairSummary}${baselineSummary}${suffix}
`
        );
        if (runReport.collectionErrors.length > 0) {
          process.stdout.write(
            `${runReport.collectionErrors.length} collection error(s)
`
          );
        }
        if (runnerConfigErrors > 0) {
          process.stdout.write(`${runnerConfigErrors} runner config error(s)
`);
        }
        if (options.noMutate) {
          process.stdout.write("mutation stage skipped (--no-mutate)\n");
        }
        process.stdout.write(`${runLogLine(data.runLog)}
`);
      } else {
        const text = renderReport(data, options.format);
        if (options.out === null) {
          process.stdout.write(text.endsWith("\n") ? text : `${text}
`);
        } else {
          writeFileSync4(resolve2(options.out), text);
        }
      }
      runLog?.append(data.runLog);
      runLog?.close();
      const liveFailure = live && targets.length > 0 && report.generated.length === 0;
      if (liveFailure) {
        process.stderr.write(
          "live run generated zero tests; treating the run as failed\n"
        );
      }
      return runReport.ok && report.failures.length === 0 && failedBaseline === 0 && !liveFailure ? 0 : 1;
    } catch (error) {
      if (error instanceof OutOfMemoryError) {
        return emitRunFailure({
          failure: error.message,
          functionsMapped: functions.length,
          mocked,
          format: options.format,
          out: options.out,
          runLog,
          durationMs: Date.now() - runStarted,
          skipped
        });
      }
      throw error;
    } finally {
      removeWorkspace(workspace);
    }
  }
  runLog?.close();
  const untested = usage.filter((entry2) => !entry2.tested).map((entry2) => entry2.function.name).sort();
  const names = untested.length > 0 ? untested.join(", ") : "none";
  process.stdout.write(
    `${usage.length} changed, ${untested.length} untested: ${names}
`
  );
  return 0;
}
var entry = process.argv[1];
if (entry !== void 0 && isThisModule(entry)) {
  process.exitCode = await main(process.argv.slice(2));
}
function isThisModule(entry2) {
  try {
    return realpathSync(entry2) === realpathSync(fileURLToPath2(import.meta.url));
  } catch {
    return false;
  }
}
export {
  main
};
