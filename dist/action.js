#!/usr/bin/env node

// src/action.ts
import { spawnSync as spawnSync2 } from "child_process";
import {
  appendFileSync,
  existsSync as existsSync3,
  mkdtempSync as mkdtempSync2,
  readFileSync as readFileSync2,
  realpathSync,
  rmSync as rmSync2
} from "fs";
import { tmpdir as tmpdir2 } from "os";
import { dirname as dirname3, join as join4 } from "path";
import { fileURLToPath as fileURLToPath2 } from "url";

// src/deps.ts
import { existsSync } from "fs";
import { createRequire } from "module";
import { basename, dirname, join } from "path";
var require2 = createRequire(import.meta.url);
function packageRoot(name) {
  const resolved = require2.resolve(name);
  let directory = dirname(resolved);
  while (directory !== dirname(directory)) {
    if (existsSync(join(directory, "package.json"))) {
      return directory;
    }
    directory = dirname(directory);
  }
  throw new Error(`cannot locate the ${name} package`);
}
function tryResolve(name) {
  try {
    return require2.resolve(name);
  } catch {
    return null;
  }
}
function modulesDirectory() {
  const parent = dirname(packageRoot("vitest"));
  if (basename(parent) === "node_modules") {
    return parent;
  }
  const local = join(parent, "node_modules");
  return existsSync(local) ? local : parent;
}

// src/report.ts
import { readFileSync } from "fs";
import { join as join2 } from "path";
import { fileURLToPath } from "url";

// src/runlog.ts
import { closeSync, fsyncSync, openSync, writeSync } from "fs";
function runLogLine(entry2) {
  return JSON.stringify(entry2);
}

// src/report.ts
var REPORT_MARKER = "testgap";
var TOOL_ROOT = fileURLToPath(new URL("..", import.meta.url));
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

// src/sandbox.ts
import { spawnSync } from "child_process";
import {
  existsSync as existsSync2,
  mkdtempSync,
  rmSync,
  writeFileSync
} from "fs";
import { tmpdir } from "os";
import { dirname as dirname2, join as join3 } from "path";
var HOSTS_CONTENT = "127.0.0.1 localhost\n::1 localhost\n";
var SANDBOX_GIT_CONFIG_CONTENT = "[user]\n	name = TestGap\n	email = testgap@localhost\n";
function ensureGitConfigFile() {
  const path = join3(tmpdir(), "testgap-sandbox-gitconfig");
  if (!existsSync2(path)) {
    writeFileSync(path, SANDBOX_GIT_CONFIG_CONTENT, { mode: 420 });
  }
  return path;
}
function ensureHostsFile() {
  const path = join3(tmpdir(), "testgap-sandbox-hosts");
  if (!existsSync2(path)) {
    writeFileSync(path, HOSTS_CONTENT, { mode: 420 });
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
    if (!existsSync2(path) || seen.has(path)) {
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
  const directory = mkdtempSync(join3(tmpdir(), "testgap-probe-"));
  try {
    const result = spawnSync(
      "bwrap",
      bwrapInvocation(directory, "/usr/bin/true", [], readOnly),
      { timeout: 1e4, stdio: "ignore" }
    );
    return result.status === 0;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
function detectSandbox(readOnly = []) {
  const paths = [
    ...RUNTIME_PATHS,
    dirname2(process.execPath),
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

// src/action.ts
var COMMENT_MARKER = "<!-- testgap-action -->";
var DEFAULT_API_URL = "https://api.github.com";
var ACTION_ROOT = dirname3(dirname3(fileURLToPath2(import.meta.url)));
function defaultRunCli(args, env) {
  const cli = join4(dirname3(fileURLToPath2(import.meta.url)), "cli.js");
  const result = spawnSync2(process.execPath, [cli, ...args], {
    cwd: env["GITHUB_WORKSPACE"] ?? process.cwd(),
    // Only the explicitly built child environment; nothing is inherited.
    env,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024
  });
  return { status: result.status, stderr: `${result.stderr ?? ""}`.trim() };
}
function installRuntimeDeps(log) {
  if (tryResolve("vitest") !== null) {
    return true;
  }
  const result = spawnSync2(
    "npm",
    ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--omit=dev"],
    {
      cwd: ACTION_ROOT,
      encoding: "utf8",
      timeout: 3e5,
      env: {
        PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
        HOME: process.env["HOME"] ?? ACTION_ROOT,
        npm_config_update_notifier: "false"
      }
    }
  );
  if (result.status !== 0 || tryResolve("vitest") === null) {
    const detail = `${result.stderr ?? ""}`.trim().slice(-800);
    log(
      `::warning::could not install the action's pinned dependencies${detail.length > 0 ? `: ${detail.replace(/\n/g, "%0A")}` : ""}`
    );
    return false;
  }
  return true;
}
function input(env, name) {
  const upper = name.toUpperCase();
  const value = env[`INPUT_${upper}`] ?? env[`INPUT_${upper.replace(/-/g, "_")}`];
  return value !== void 0 && value.length > 0 ? value : void 0;
}
function fetchBase(workspace, sha, log) {
  const gitEnv = {
    PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: process.env["HOME"] ?? workspace,
    GIT_TERMINAL_PROMPT: "0"
  };
  const present = spawnSync2("git", ["-C", workspace, "cat-file", "-e", sha], {
    env: gitEnv
  });
  if (present.status === 0) {
    return;
  }
  const fetched = spawnSync2(
    "git",
    ["-C", workspace, "fetch", "--no-tags", "origin", sha],
    { encoding: "utf8", env: gitEnv }
  );
  if (fetched.status !== 0) {
    log(`::warning::could not fetch base commit ${sha}`);
  }
}
async function githubRequest(fetchImpl, url, token, init = {}) {
  const response = await fetchImpl(url, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "user-agent": "testgap-action",
      "content-type": "application/json",
      ...init.headers ?? {}
    }
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`GitHub API ${response.status}: ${detail}`);
  }
  return response.status === 204 ? null : response.json();
}
var OBJECT_ID = /^[0-9a-f]{40}$/i;
function parsePrNumber(value) {
  if (value === void 0 || !/^[1-9][0-9]*$/.test(value)) {
    return void 0;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : void 0;
}
async function authenticatedLogin(fetchImpl, apiUrl, token) {
  try {
    const user = await githubRequest(
      fetchImpl,
      `${apiUrl}/user`,
      token
    );
    return user?.login ?? null;
  } catch {
    return null;
  }
}
async function upsertComment(fetchImpl, apiUrl, repo, prNumber, token, login, body) {
  const listUrl = `${apiUrl}/repos/${repo}/issues/${prNumber}/comments?per_page=100`;
  const listed = await githubRequest(fetchImpl, listUrl, token);
  const existing = (listed ?? []).find(
    (comment) => (comment.body ?? "").startsWith(COMMENT_MARKER) && (login !== null ? comment.user?.login === login : comment.user?.login === "github-actions[bot]")
  );
  if (existing?.id !== void 0) {
    await githubRequest(
      fetchImpl,
      `${apiUrl}/repos/${repo}/issues/comments/${existing.id}`,
      token,
      { method: "PATCH", body: JSON.stringify({ body }) }
    );
    return "updated";
  }
  await githubRequest(
    fetchImpl,
    `${apiUrl}/repos/${repo}/issues/${prNumber}/comments`,
    token,
    { method: "POST", body: JSON.stringify({ body }) }
  );
  return "created";
}
async function runAction(env, deps = {}) {
  const log = deps.log ?? ((line) => process.stdout.write(`${line}
`));
  const runCli = deps.runCli ?? defaultRunCli;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const eventPath = env["GITHUB_EVENT_PATH"];
  if (eventPath === void 0 || !existsSync3(eventPath)) {
    log("::error::GITHUB_EVENT_PATH is not set");
    return 1;
  }
  let event;
  try {
    event = JSON.parse(readFileSync2(eventPath, "utf8"));
  } catch {
    log("::error::could not parse the GitHub event");
    return 1;
  }
  const prNumber = event.pull_request?.number ?? parsePrNumber(input(env, "pr-number"));
  const baseSha = event.pull_request?.base?.sha ?? input(env, "base-sha");
  const headRef = event.pull_request?.number !== void 0 ? "HEAD" : input(env, "head-sha") ?? "HEAD";
  if (prNumber === void 0 || !Number.isSafeInteger(prNumber) || prNumber <= 0) {
    log(
      "::error::TestGap needs a pull_request event or a positive pr-number input"
    );
    return 1;
  }
  if (baseSha === void 0 || !OBJECT_ID.test(baseSha)) {
    log(
      "::error::TestGap needs a full 40-character base-sha input (or a pull_request event)"
    );
    return 1;
  }
  if (headRef !== "HEAD" && !OBJECT_ID.test(headRef)) {
    log("::error::head-sha must be a full 40-character commit SHA");
    return 1;
  }
  const workspace = env["GITHUB_WORKSPACE"] ?? process.cwd();
  const repo = env["GITHUB_REPOSITORY"];
  const token = input(env, "github-token") ?? env["GITHUB_TOKEN"] ?? "";
  const apiUrl = env["GITHUB_API_URL"] ?? DEFAULT_API_URL;
  const apiKey = input(env, "fireworks-api-key") ?? "";
  const model = input(env, "model") ?? env["TESTGAP_MODEL"];
  const maxFunctions = input(env, "max-functions");
  const mock = input(env, "mock-responses") ?? env["TESTGAP_MOCK_RESPONSES"];
  const live = mock === void 0;
  if (live && model === void 0) {
    log(
      '::error::TestGap needs an explicit model for a live run: set the model input or TESTGAP_MODEL (use "auto" to let the route choose)'
    );
    return 1;
  }
  const ensureDeps = deps.ensureDeps ?? (() => installRuntimeDeps(log));
  if (!ensureDeps()) {
    log(
      "::warning::TestGap did not run: its pinned runtime dependencies are unavailable"
    );
    return 0;
  }
  const sandbox = deps.sandbox !== void 0 ? deps.sandbox : detectSandbox([ACTION_ROOT, modulesDirectory()]);
  if (sandbox === null) {
    const note = "TestGap did not run: no working bubblewrap sandbox is available for untrusted tests.";
    log(`::warning::${note}`);
    const summaryFile = env["GITHUB_STEP_SUMMARY"];
    if (summaryFile !== void 0) {
      try {
        appendFileSync(summaryFile, `### TestGap

${note}
`);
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
  const reportDirectory = mkdtempSync2(join4(tmpdir2(), "testgap-action-"));
  const homeDirectory = mkdtempSync2(join4(tmpdir2(), "testgap-home-"));
  const reportPath = join4(reportDirectory, "report.json");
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
      reportPath
    ];
    if (maxFunctions !== void 0) {
      args.push("--max-functions", maxFunctions);
    }
    if (model !== void 0) {
      args.push("--model", model);
    }
    if (mock !== void 0) {
      args.push("--mock", mock);
    }
    const childEnv = {
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: homeDirectory,
      TMPDIR: homeDirectory,
      LANG: "C.UTF-8",
      TZ: "UTC",
      CI: "1",
      GITHUB_WORKSPACE: workspace
    };
    if (apiKey.length > 0) {
      childEnv["FIREWORKS_API_KEY"] = apiKey;
    }
    const result = runCli(args, childEnv);
    if (result.status !== 0) {
      const detail = result.stderr.slice(-1500);
      if (live) {
        log(
          `::error::TestGap live run exited with status ${result.status ?? "unknown"}; no comment posted`
        );
        if (detail.length > 0) {
          log(`::error::${detail.replace(/\n/g, "%0A")}`);
        }
        return 1;
      }
      log(
        `::warning::TestGap run exited with status ${result.status ?? "unknown"}; the pull request is not failed`
      );
      if (detail.length > 0) {
        log(`::warning::${detail.replace(/\n/g, "%0A")}`);
      }
    }
    if (!existsSync3(reportPath)) {
      if (live) {
        log("::error::TestGap live run produced no report; no comment posted");
        return 1;
      }
      log("::warning::TestGap produced no report; nothing to comment");
      return 0;
    }
    let data;
    try {
      data = JSON.parse(readFileSync2(reportPath, "utf8"));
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
        "::error::TestGap live run generated zero tests; no comment posted"
      );
      return 1;
    }
    log(summaryLine(data.summary));
    log(runLogLine(data.runLog));
    const markdown = renderMarkdown(data);
    const summaryFile = env["GITHUB_STEP_SUMMARY"];
    if (summaryFile !== void 0) {
      try {
        appendFileSync(
          summaryFile,
          `${markdown}
### Run log

\`\`\`
${runLogLine(data.runLog)}
\`\`\`
`
        );
      } catch {
        log("::warning::could not write the job summary");
      }
    }
    if (repo === void 0 || token.length === 0) {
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
        `${COMMENT_MARKER}
${markdown}`
      );
      log(`comment ${outcome}`);
    } catch (error) {
      log(
        `::warning::could not write the pull request comment: ${error.message}`
      );
    }
    return 0;
  } finally {
    rmSync2(reportDirectory, { recursive: true, force: true });
    rmSync2(homeDirectory, { recursive: true, force: true });
  }
}
var entry = process.argv[1];
if (entry !== void 0 && isThisModule(entry)) {
  process.exitCode = await runAction(process.env);
}
function isThisModule(entry2) {
  try {
    return realpathSync(entry2) === realpathSync(fileURLToPath2(import.meta.url));
  } catch {
    return false;
  }
}
export {
  COMMENT_MARKER,
  runAction
};
