/**
 * GitHub Action entry point.
 *
 * Runs the pipeline for a pull request through the bundled CLI, prints the
 * one-line summary, writes the job summary and creates or updates a single
 * sticky pull request comment carrying the Markdown report.
 *
 * Security posture:
 * - Untrusted code (the PR's modules and the generated tests) is executed only
 *   inside a real isolation mechanism (bwrap or a private network namespace)
 *   with a credential-free environment. When no mechanism is available the
 *   action fails closed: it warns, records that nothing ran, and exits 0.
 * - The GitHub token never reaches the child process. Only this module uses it,
 *   and only to read its own identity and to write its own sticky comment.
 * - The action never fails the pull request because the model was unavailable
 *   or returned something unusable; those become warnings.
 */

import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { modulesDirectory, tryResolve } from "./deps.js";
import {
  renderMarkdown,
  summaryLine,
  type ReportData,
} from "./report.js";
import { runLogLine } from "./runlog.js";
import { detectSandbox, type Sandbox } from "./sandbox.js";

/** Marker that makes the pull request comment sticky. */
export const COMMENT_MARKER = "<!-- testgap-action -->";

const DEFAULT_API_URL = "https://api.github.com";

/** Root of the action package (one level above `dist/`). */
const ACTION_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

interface PullRequestEvent {
  readonly pull_request?: {
    readonly number?: number;
    readonly base?: { readonly sha?: string };
  };
}

/** Injected collaborators, so the action is testable without GitHub. */
export interface ActionDeps {
  readonly fetchImpl?: typeof fetch;
  readonly runCli?: (
    args: readonly string[],
    env: Record<string, string | undefined>,
  ) => { readonly status: number | null; readonly stderr: string };
  readonly log?: (line: string) => void;
  /** Isolation mechanism override; defaults to `detectSandbox()`. */
  readonly sandbox?: Sandbox | null;
  /** Dependency bootstrap override; defaults to the pinned `npm ci`. */
  readonly ensureDeps?: () => boolean;
}

function defaultRunCli(
  args: readonly string[],
  env: Record<string, string | undefined>,
): { status: number | null; stderr: string } {
  const cli = join(dirname(fileURLToPath(import.meta.url)), "cli.js");
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: env["GITHUB_WORKSPACE"] ?? process.cwd(),
    // Only the explicitly built child environment; nothing is inherited.
    env: env as Record<string, string>,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return { status: result.status, stderr: `${result.stderr ?? ""}`.trim() };
}

/**
 * Installs the action's own pinned runtime dependencies when they are absent.
 *
 * A JS action is downloaded without `node_modules`. Vitest cannot be bundled,
 * so it is installed from the action's committed lockfile, with lifecycle
 * scripts disabled so no fetched package code runs here.
 */
function installRuntimeDeps(log: (line: string) => void): boolean {
  if (tryResolve("vitest") !== null) {
    return true;
  }
  const result = spawnSync(
    "npm",
    ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--omit=dev"],
    {
      cwd: ACTION_ROOT,
      encoding: "utf8",
      timeout: 300_000,
      env: {
        PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
        HOME: process.env["HOME"] ?? ACTION_ROOT,
        npm_config_update_notifier: "false",
      },
    },
  );
  if (result.status !== 0 || tryResolve("vitest") === null) {
    const detail = `${result.stderr ?? ""}`.trim().slice(-800);
    log(
      `::warning::could not install the action's pinned dependencies${
        detail.length > 0 ? `: ${detail.replace(/\n/g, "%0A")}` : ""
      }`,
    );
    return false;
  }
  return true;
}

function input(
  env: Record<string, string | undefined>,
  name: string,
): string | undefined {
  const upper = name.toUpperCase();
  // GitHub passes inputs as INPUT_<NAME>; the composite wrapper sets the
  // underscore spelling, while dashed names still work.
  const value =
    env[`INPUT_${upper}`] ?? env[`INPUT_${upper.replace(/-/g, "_")}`];
  return value !== undefined && value.length > 0 ? value : undefined;
}

function fetchBase(
  workspace: string,
  sha: string,
  log: (line: string) => void,
): void {
  const gitEnv = {
    PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: process.env["HOME"] ?? workspace,
    GIT_TERMINAL_PROMPT: "0",
  };
  const present = spawnSync("git", ["-C", workspace, "cat-file", "-e", sha], {
    env: gitEnv,
  });
  if (present.status === 0) {
    return;
  }
  const fetched = spawnSync(
    "git",
    ["-C", workspace, "fetch", "--no-tags", "origin", sha],
    { encoding: "utf8", env: gitEnv },
  );
  if (fetched.status !== 0) {
    log(`::warning::could not fetch base commit ${sha}`);
  }
}

interface GitHubComment {
  readonly id?: number;
  readonly body?: string;
  readonly user?: { readonly login?: string; readonly type?: string };
}

async function githubRequest(
  fetchImpl: typeof fetch,
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<unknown> {
  const response = await fetchImpl(url, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "user-agent": "testgap-action",
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`GitHub API ${response.status}: ${detail}`);
  }
  return response.status === 204 ? null : response.json();
}

/** A full git object id (40 hex characters). */
const OBJECT_ID = /^[0-9a-f]{40}$/i;

function parsePrNumber(value: string | undefined): number | undefined {
  if (value === undefined || !/^[1-9][0-9]*$/.test(value)) {
    return undefined;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

/**
 * The login of the account behind `token`, or null when it cannot be read.
 */
async function authenticatedLogin(
  fetchImpl: typeof fetch,
  apiUrl: string,
  token: string,
): Promise<string | null> {
  try {
    const user = (await githubRequest(
      fetchImpl,
      `${apiUrl}/user`,
      token,
    )) as { login?: string } | null;
    return user?.login ?? null;
  } catch {
    // GitHub App installation tokens can be refused here (HTTP 403). The
    // comment author check then falls back to the bot type below.
    return null;
  }
}

/**
 * Creates or updates the single sticky comment carrying `body`.
 *
 * Only a comment written by the authenticated identity is updated: its login
 * when `/user` is readable, otherwise a comment authored by a bot (the default
 * `GITHUB_TOKEN` is an installation token and its comments are bots). A
 * comment that merely copies the marker from someone else is left alone.
 */
async function upsertComment(
  fetchImpl: typeof fetch,
  apiUrl: string,
  repo: string,
  prNumber: number,
  token: string,
  login: string | null,
  body: string,
): Promise<"created" | "updated"> {
  const listUrl = `${apiUrl}/repos/${repo}/issues/${prNumber}/comments?per_page=100`;
  const listed = (await githubRequest(fetchImpl, listUrl, token)) as
    | readonly GitHubComment[]
    | null;
  const existing = (listed ?? []).find(
    (comment) =>
      (comment.body ?? "").startsWith(COMMENT_MARKER) &&
      (login !== null
        ? comment.user?.login === login
        : comment.user?.login === "github-actions[bot]"),
  );

  if (existing?.id !== undefined) {
    await githubRequest(
      fetchImpl,
      `${apiUrl}/repos/${repo}/issues/comments/${existing.id}`,
      token,
      { method: "PATCH", body: JSON.stringify({ body }) },
    );
    return "updated";
  }

  await githubRequest(
    fetchImpl,
    `${apiUrl}/repos/${repo}/issues/${prNumber}/comments`,
    token,
    { method: "POST", body: JSON.stringify({ body }) },
  );
  return "created";
}

/** Runs the action and returns the process exit code. */
export async function runAction(
  env: Record<string, string | undefined>,
  deps: ActionDeps = {},
): Promise<number> {
  const log = deps.log ?? ((line: string) => process.stdout.write(`${line}\n`));
  const runCli = deps.runCli ?? defaultRunCli;
  const fetchImpl = deps.fetchImpl ?? fetch;

  const eventPath = env["GITHUB_EVENT_PATH"];
  if (eventPath === undefined || !existsSync(eventPath)) {
    log("::error::GITHUB_EVENT_PATH is not set");
    return 1;
  }
  let event: PullRequestEvent;
  try {
    event = JSON.parse(readFileSync(eventPath, "utf8")) as PullRequestEvent;
  } catch {
    log("::error::could not parse the GitHub event");
    return 1;
  }
  const prNumber =
    event.pull_request?.number ??
    parsePrNumber(input(env, "pr-number"));
  const baseSha = event.pull_request?.base?.sha ?? input(env, "base-sha");
  const headRef =
    event.pull_request?.number !== undefined
      ? "HEAD"
      : (input(env, "head-sha") ?? "HEAD");
  if (
    prNumber === undefined ||
    !Number.isSafeInteger(prNumber) ||
    prNumber <= 0
  ) {
    log(
      "::error::TestGap needs a pull_request event or a positive pr-number input",
    );
    return 1;
  }
  if (baseSha === undefined || !OBJECT_ID.test(baseSha)) {
    log(
      "::error::TestGap needs a full 40-character base-sha input (or a pull_request event)",
    );
    return 1;
  }
  if (headRef !== "HEAD" && !OBJECT_ID.test(headRef)) {
    log("::error::head-sha must be a full 40-character commit SHA");
    return 1;
  }

  const workspace = env["GITHUB_WORKSPACE"] ?? process.cwd();
  const repo = env["GITHUB_REPOSITORY"];
  const token =
    input(env, "github-token") ?? env["GITHUB_TOKEN"] ?? "";
  const apiUrl = env["GITHUB_API_URL"] ?? DEFAULT_API_URL;
  const apiKey = input(env, "fireworks-api-key") ?? "";
  const model = input(env, "model") ?? env["TESTGAP_MODEL"];
  const maxFunctions = input(env, "max-functions");
  const mock = input(env, "mock-responses") ?? env["TESTGAP_MOCK_RESPONSES"];
  const live = mock === undefined;
  if (live && model === undefined) {
    log(
      '::error::TestGap needs an explicit model for a live run: set the model input or TESTGAP_MODEL (use "auto" to let the route choose)',
    );
    return 1;
  }

  // Fail closed: untrusted PR code and generated tests run only inside the
  // bubblewrap sandbox, including mocked PR runs. Without it nothing runs.
  const ensureDeps = deps.ensureDeps ?? (() => installRuntimeDeps(log));
  if (!ensureDeps()) {
    log(
      "::warning::TestGap did not run: its pinned runtime dependencies are unavailable",
    );
    return 0;
  }

  const sandbox =
    deps.sandbox !== undefined
      ? deps.sandbox
      : detectSandbox([ACTION_ROOT, modulesDirectory()]);
  if (sandbox === null) {
    const note =
      "TestGap did not run: no working bubblewrap sandbox is available for untrusted tests.";
    log(`::warning::${note}`);
    const summaryFile = env["GITHUB_STEP_SUMMARY"];
    if (summaryFile !== undefined) {
      try {
        appendFileSync(summaryFile, `### TestGap\n\n${note}\n`);
      } catch {
        log("::warning::could not write the job summary");
      }
    }
    return 0;
  }

  fetchBase(workspace, baseSha, log);
  if (headRef !== "HEAD") {
    fetchBase(workspace, headRef, log);
  }

  const reportDirectory = mkdtempSync(join(tmpdir(), "testgap-action-"));
  // A private home/temp for the trusted CLI process, outside the PR checkout.
  const homeDirectory = mkdtempSync(join(tmpdir(), "testgap-home-"));
  const reportPath = join(reportDirectory, "report.json");
  try {
    const args = [
      "run",
      "--base",
      baseSha,
      "--head",
      headRef,
      "--format",
      "json",
      "--out",
      reportPath,
    ];
    if (maxFunctions !== undefined) {
      args.push("--max-functions", maxFunctions);
    }
    if (model !== undefined) {
      args.push("--model", model);
    }
    if (mock !== undefined) {
      args.push("--mock", mock);
    }

    // The child gets an explicit, credential-free environment: no GitHub
    // token, no inputs, no event path, no inherited variables. Its home and
    // temp live in a private runner directory, never in the PR checkout.
    const childEnv: Record<string, string> = {
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: homeDirectory,
      TMPDIR: homeDirectory,
      LANG: "C.UTF-8",
      TZ: "UTC",
      CI: "1",
      GITHUB_WORKSPACE: workspace,
    };
    if (apiKey.length > 0) {
      childEnv["FIREWORKS_API_KEY"] = apiKey;
    }

    const result = runCli(args, childEnv);
    if (result.status !== 0) {
      const detail = result.stderr.slice(-1_500);
      if (live) {
        // Strict live run: any model error (non-200 status, empty or
        // unparsable answer) fails the run and posts no success comment.
        log(
          `::error::TestGap live run exited with status ${result.status ?? "unknown"}; no comment posted`,
        );
        if (detail.length > 0) {
          log(`::error::${detail.replace(/\n/g, "%0A")}`);
        }
        return 1;
      }
      log(
        `::warning::TestGap run exited with status ${result.status ?? "unknown"}; the pull request is not failed`,
      );
      if (detail.length > 0) {
        log(`::warning::${detail.replace(/\n/g, "%0A")}`);
      }
    }

    if (!existsSync(reportPath)) {
      if (live) {
        log("::error::TestGap live run produced no report; no comment posted");
        return 1;
      }
      log("::warning::TestGap produced no report; nothing to comment");
      return 0;
    }

    let data: ReportData;
    try {
      data = JSON.parse(readFileSync(reportPath, "utf8")) as ReportData;
    } catch {
      if (live) {
        log("::error::TestGap live report was not valid JSON; no comment posted");
        return 1;
      }
      log("::warning::TestGap report was not valid JSON");
      return 0;
    }

    if (live && data.summary.generated === 0) {
      log(
        "::error::TestGap live run generated zero tests; no comment posted",
      );
      return 1;
    }

    log(summaryLine(data.summary));
    log(runLogLine(data.runLog));
    const markdown = renderMarkdown(data);

    const summaryFile = env["GITHUB_STEP_SUMMARY"];
    if (summaryFile !== undefined) {
      try {
        appendFileSync(
          summaryFile,
          `${markdown}\n### Run log\n\n\`\`\`\n${runLogLine(data.runLog)}\n\`\`\`\n`,
        );
      } catch {
        log("::warning::could not write the job summary");
      }
    }

    if (repo === undefined || token.length === 0) {
      log("::warning::no github-token or GITHUB_REPOSITORY; skipped the pull request comment");
      return 0;
    }

    try {
      const login = await authenticatedLogin(fetchImpl, apiUrl, token);
      const outcome = await upsertComment(
        fetchImpl,
        apiUrl,
        repo,
        prNumber,
        token,
        login,
        `${COMMENT_MARKER}\n${markdown}`,
      );
      log(`comment ${outcome}`);
    } catch (error) {
      log(
        `::warning::could not write the pull request comment: ${(error as Error).message}`,
      );
    }
    return 0;
  } finally {
    rmSync(reportDirectory, { recursive: true, force: true });
    rmSync(homeDirectory, { recursive: true, force: true });
  }
}

const entry = process.argv[1];
if (entry !== undefined && isThisModule(entry)) {
  process.exitCode = await runAction(process.env);
}

/** Whether `entry` is this module, compared on real paths (bin symlinks). */
function isThisModule(entry: string): boolean {
  try {
    return (
      realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}
