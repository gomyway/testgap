/**
 * Runs the generated tests with Vitest on the PR head.
 *
 * The analysed tree is copied to a throwaway directory, the generated files
 * live inside that copy, and Vitest is spawned there with the JSON reporter
 * limited to those files. The copy keeps the real checkout untouched: no
 * Vitest cache, coverage output, report file or generated test lands in the
 * repository being analysed. The whole run has a hard timeout (120 s by
 * default).
 *
 * A test file that throws while it is being collected produces no assertion
 * results, so its suite failure is reported separately and makes the run not
 * okay; the caller must not treat "everything that did run passed" as success.
 */

import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative, sep } from "node:path";
import { modulesDirectory, vitestBin } from "./deps.js";
import type { ChangedFunction } from "./functions.js";
import { mutateFunction, type Mutant } from "./mutate.js";
import { sandboxEnv, type Sandbox } from "./sandbox.js";

/** Default wall-clock limit for one Vitest run. */
export const DEFAULT_TIMEOUT_MS = 120_000;

const EXCLUDED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "coverage",
]);

const RUNNER_CONFIG = `import { defineConfig } from "vitest/config";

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

/** Outcome of one test case. */
export type TestStatus = "passed" | "failed" | "skipped";

/** One test case reported by Vitest. */
export interface TestResult {
  /** Test file, relative to the analysed root. */
  readonly file: string;
  /** Full test name, including enclosing `describe` blocks. */
  readonly name: string;
  readonly status: TestStatus;
  readonly durationMs: number;
  readonly failureMessages: readonly string[];
}

/** A test file that failed before producing any test result. */
export interface SuiteFailure {
  /** Test file, relative to the analysed root. */
  readonly file: string;
  readonly message: string;
}

/** Outcome of one Vitest run. */
export interface RunReport {
  readonly results: readonly TestResult[];
  readonly passed: number;
  readonly failed: number;
  readonly skipped: number;
  /** Files that failed to collect or whose suite errored. */
  readonly collectionErrors: readonly SuiteFailure[];
  /** Vitest exit code, or `null` when it was killed. */
  readonly exitCode: number | null;
  readonly timedOut: boolean;
  /** Tail of Vitest's own output, useful when the report file is missing. */
  readonly output: string;
  /** True only when every file ran and every test passed. */
  readonly ok: boolean;
}

/** Options for one run. */
export interface RunOptions {
  /** Hard wall-clock limit. Default 120 s. */
  readonly timeoutMs?: number;
  /** Isolation mechanism for untrusted tests. Null means none is available. */
  readonly sandbox?: Sandbox | null;
  /**
   * Development escape hatch for trusted local runs. The action never sets
   * this: without a sandbox the run fails closed.
   */
  readonly allowUnsandboxed?: boolean;
}

/** Thrown when untrusted tests would run without an isolation mechanism. */
export class IsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IsolationError";
  }
}

interface AssertionResult {
  readonly fullName?: string;
  readonly title?: string;
  readonly status?: string;
  readonly duration?: number;
  readonly failureMessages?: readonly string[];
}

interface SuiteResult {
  readonly name?: string;
  readonly status?: string;
  readonly message?: string;
  readonly assertionResults?: readonly AssertionResult[];
}

interface JsonReport {
  readonly success?: boolean;
  readonly testResults?: readonly SuiteResult[];
}

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function statusOf(value: string | undefined): TestStatus {
  if (value === "passed") {
    return "passed";
  }
  if (value === "skipped" || value === "pending" || value === "todo") {
    return "skipped";
  }
  return "failed";
}

function relativeFile(root: string, name: string | undefined): string {
  return name === undefined ? "" : toPosix(relative(root, name));
}

/**
 * Parses Vitest's JSON reporter output into flat per-test results plus the
 * suites that produced no results at all (collection failures).
 */
export function parseReport(
  raw: string,
  root: string,
): { results: TestResult[]; collectionErrors: SuiteFailure[] } {
  const report = JSON.parse(raw) as JsonReport;
  const results: TestResult[] = [];
  const collectionErrors: SuiteFailure[] = [];

  for (const suite of report.testResults ?? []) {
    const file = relativeFile(root, suite.name);
    const assertions = suite.assertionResults ?? [];
    const message = (suite.message ?? "").trim();
    if (assertions.length === 0) {
      if (suite.status === "failed" || message.length > 0) {
        collectionErrors.push({
          file,
          message: message.length > 0 ? message : "test file produced no results",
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
        failureMessages: assertion.failureMessages ?? [],
      });
    }
  }
  return { results, collectionErrors };
}

/**
 * Installs the analysed project's own dependencies inside a throwaway
 * workspace.
 *
 * Real projects need them for their tsconfig (which often extends a shared
 * config package), for their type declarations and at test runtime. The
 * install never runs lifecycle scripts. When it succeeds, links to the tool's
 * own Vitest are restored so generated tests keep resolving `vitest`.
 */
function installProjectDependencies(workspace: string): boolean {
  if (!existsSync(join(workspace, "package.json"))) {
    return false;
  }
  const env = {
    PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: workspace,
    npm_config_update_notifier: "false",
  };
  let install = spawnSync(
    "npm",
    ["ci", "--ignore-scripts", "--no-audit", "--no-fund"],
    { cwd: workspace, encoding: "utf8", timeout: 300_000, env },
  );
  if (install.status !== 0) {
    // Real projects do not always ship a lockfile; resolve from package.json.
    install = spawnSync(
      "npm",
      ["install", "--ignore-scripts", "--no-audit", "--no-fund"],
      { cwd: workspace, encoding: "utf8", timeout: 300_000, env },
    );
  }
  if (install.status !== 0) {
    return false;
  }
  const nodeModules = join(workspace, "node_modules");
  for (const name of ["vitest", "typescript"]) {
    const target = join(modulesDirectory(), name);
    if (!existsSync(target)) {
      continue;
    }
    rmSync(join(nodeModules, name), { recursive: true, force: true });
    symlinkSync(target, join(nodeModules, name), "dir");
  }
  return true;
}

/**
 * Copies the analysed tree into a fresh throwaway workspace and links the
 * tool's own `node_modules` into it, so Vitest and the test imports resolve
 * without touching the original tree.
 */
export function createWorkspace(root: string): string {
  const modules = modulesDirectory();
  if (!existsSync(modules)) {
    throw new Error("vitest is not installed for this package");
  }
  const workspace = mkdtempSync(join(tmpdir(), "testgap-run-"));
  cpSync(root, workspace, {
    recursive: true,
    filter: (source) => !EXCLUDED_DIRECTORIES.has(basename(source)),
  });
  symlinkSync(modules, join(workspace, "node_modules"), "dir");
  installProjectDependencies(workspace);
  writeFileSync(join(workspace, "vitest.runner.config.ts"), RUNNER_CONFIG);
  return workspace;
}

/** Deletes a workspace created by `createWorkspace`. */
export function removeWorkspace(workspace: string): void {
  rmSync(workspace, { recursive: true, force: true });
}

/**
 * Runs the given generated test files inside an existing workspace.
 *
 * `files` are paths relative to the workspace; they are passed as Vitest
 * filters so only those files run.
 */
export function runInWorkspace(
  workspace: string,
  files: readonly string[],
  options: RunOptions = {},
): RunReport {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const bin = vitestBin();
  if (!existsSync(bin)) {
    throw new Error("vitest is not installed for this package");
  }

  const sandbox = options.sandbox ?? null;
  if (sandbox === null && options.allowUnsandboxed !== true) {
    throw new IsolationError(
      "no isolation mechanism is available; refusing to run untrusted tests",
    );
  }

  const reportFile = "vitest-report.json";
  const vitestArgs = [
    bin,
    "run",
    "--root",
    workspace,
    "--config",
    "vitest.runner.config.ts",
    "--reporter=json",
    "--outputFile",
    reportFile,
    ...files,
  ];
  const invocation =
    sandbox === null
      ? { command: process.execPath, args: vitestArgs }
      : sandbox.build(workspace, process.execPath, vitestArgs);

  const result = spawnSync(invocation.command, invocation.args, {
    cwd: workspace,
    env: sandboxEnv(workspace),
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });

  const timedOut =
    (result.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT";
  const reportPath = join(workspace, reportFile);
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();

  let results: TestResult[] = [];
  let collectionErrors: SuiteFailure[] = [];
  if (existsSync(reportPath)) {
    try {
      const parsed = parseReport(readFileSync(reportPath, "utf8"), workspace);
      results = parsed.results;
      collectionErrors = parsed.collectionErrors;
    } catch {
      collectionErrors = [
        {
          file: "",
          message: `could not parse the Vitest report: ${output.slice(-2_000)}`,
        },
      ];
    }
  } else if (!timedOut && result.status !== 0) {
    collectionErrors = [
      {
        file: "",
        message: `vitest exited with status ${result.status ?? "unknown"} without a report: ${output.slice(-2_000)}`,
      },
    ];
  }

  const passed = results.filter((entry) => entry.status === "passed").length;
  const failed = results.filter((entry) => entry.status === "failed").length;
  const skipped = results.filter((entry) => entry.status === "skipped").length;
  const ok =
    !timedOut &&
    result.status === 0 &&
    failed === 0 &&
    collectionErrors.length === 0;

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
  };
}

/**
 * Runs the given generated test files against `root` in a temporary copy.
 *
 * The copy is deleted before returning, whatever the outcome.
 */
export function runTests(
  root: string,
  files: readonly string[],
  options: RunOptions = {},
): RunReport {
  const workspace = createWorkspace(root);
  try {
    return runInWorkspace(workspace, files, options);
  } finally {
    removeWorkspace(workspace);
  }
}

/** A generated test file paired with the function it targets. */
export interface MutationEntry {
  readonly func: ChangedFunction;
  readonly testFile: string;
}

/** Result of checking one generated test file against its function's mutants. */
export interface MutationOutcome {
  readonly functionId: string;
  readonly testFile: string;
  /** Whether the test passed on the unmutated module. */
  readonly baselinePassed: boolean;
  readonly mutants: readonly Mutant[];
  /** Mutants the test caught (it failed on them). */
  readonly killed: readonly string[];
  /** Mutants the test did not catch (it still passed). */
  readonly survived: readonly string[];
  /** True when the test passed on head and failed on at least one mutant. */
  readonly verified: boolean;
  /** Mutant runs that could not be evaluated at all. */
  readonly errors: readonly string[];
}

/**
 * Checks each generated test against the mutants of its target function inside
 * an existing workspace, restoring the module after every mutant.
 *
 * Each file is first run on the unmutated module. Only a file whose baseline
 * run passes can earn a kill; a file that fails on the unchanged head is
 * reported as a failed baseline and never checked against mutants, so a broken
 * test cannot be mistaken for a bug-catching one. A test that passes on every
 * mutant is vacuous and must be dropped by the caller.
 */
export function verifyInWorkspace(
  workspace: string,
  entries: readonly MutationEntry[],
  options: RunOptions = {},
): MutationOutcome[] {
  const outcomes: MutationOutcome[] = [];
  for (const entry of entries) {
    const modulePath = join(workspace, entry.func.file);
    const original = readFileSync(modulePath, "utf8");

    const baseline = runInWorkspace(workspace, [entry.testFile], options);
    const baselinePassed =
      baseline.ok && baseline.passed > 0 && baseline.failed === 0;
    if (!baselinePassed) {
      outcomes.push({
        functionId: entry.func.id,
        testFile: entry.testFile,
        baselinePassed: false,
        mutants: [],
        killed: [],
        survived: [],
        verified: false,
        errors: baseline.collectionErrors.map((failure) => failure.message),
      });
      continue;
    }

    const mutants = mutateFunction(original, entry.func);
    const killed: string[] = [];
    const survived: string[] = [];
    const errors: string[] = [];

    for (const mutant of mutants) {
      writeFileSync(modulePath, mutant.mutatedSource);
      try {
        const report = runInWorkspace(workspace, [entry.testFile], options);
        if (report.failed > 0) {
          killed.push(mutant.id);
        } else if (!report.ok) {
          const message =
            report.collectionErrors[0]?.message ??
            (report.timedOut ? "run timed out" : "mutant run failed");
          errors.push(`${mutant.id}: ${message}`);
        } else {
          survived.push(mutant.id);
        }
      } finally {
        writeFileSync(modulePath, original);
      }
    }

    outcomes.push({
      functionId: entry.func.id,
      testFile: entry.testFile,
      baselinePassed: true,
      mutants,
      killed,
      survived,
      verified: killed.length > 0,
      errors,
    });
  }
  return outcomes;
}

/** Convenience wrapper around `verifyInWorkspace` that owns its workspace. */
export function verifyGeneratedTests(
  root: string,
  entries: readonly MutationEntry[],
  options: RunOptions = {},
): MutationOutcome[] {
  const workspace = createWorkspace(root);
  try {
    return verifyInWorkspace(workspace, entries, options);
  } finally {
    removeWorkspace(workspace);
  }
}
