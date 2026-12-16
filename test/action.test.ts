import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { COMMENT_MARKER, runAction, type ActionDeps } from "../src/action.js";
import { buildReportData } from "../src/report.js";
import type { Sandbox } from "../src/sandbox.js";

const temporaryDirectories: string[] = [];

afterEach(() => {
  while (temporaryDirectories.length > 0) {
    const directory = temporaryDirectories.pop();
    if (directory !== undefined) {
      rmSync(directory, { recursive: true, force: true });
    }
  }
});

function makeDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "testgap-action-test-"));
  temporaryDirectories.push(directory);
  return directory;
}

const REPORT_JSON = JSON.stringify(
  buildReportData({
    generated: 1,
    passOnHead: 2,
    dropped: 0,
    failedBaseline: 0,
    mocked: true,
    models: ["accounts/fireworks/models/fixture-reported"],
    providerModels: ["accounts/fireworks/models/fixture-reported"],
    truncated: 0,
    testRepairs: [],
    usageByModel: {
      "accounts/fireworks/models/fixture-reported": {
        promptTokens: 10,
        completionTokens: 5,
        totalTokens: 15,
      },
    },
    usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
    durationMs: 100,
    functionsMapped: 1,
    headResults: [],
    mutantVerdicts: [],
    verifiedTests: [],
    droppedTests: [],
  }),
);

const FAKE_SANDBOX: Sandbox = {
  description: "test sandbox",
  build: (_workspace, command, args) => ({ command, args: [...args] }),
};

interface CapturedCall {
  readonly url: string;
  readonly method: string;
  readonly body: string;
}

interface ExistingComment {
  readonly id: number;
  readonly body: string;
  readonly user?: { readonly login?: string; readonly type?: string };
}

function fakeFetch(
  existing: readonly ExistingComment[],
  options: { readonly user?: { login: string } | "forbidden" } = {},
): { fetchImpl: typeof fetch; calls: CapturedCall[] } {
  const calls: CapturedCall[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({
      url,
      method,
      body: typeof init?.body === "string" ? init.body : "",
    });
    if (url.endsWith("/user")) {
      if (options.user === "forbidden") {
        return new Response("Forbidden", { status: 403 });
      }
      return new Response(JSON.stringify(options.user ?? { login: "bot" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "GET") {
      return new Response(JSON.stringify(existing), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ id: 1 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const BASE_SHA = "0123456789abcdef0123456789abcdef01234567";
const HEAD_SHA = "89abcdef0123456789abcdef0123456789abcdef";

function makeEnv(
  directory: string,
  overrides: Record<string, string | undefined> = {},
): Record<string, string | undefined> {
  const eventPath = join(directory, "event.json");
  writeFileSync(
    eventPath,
    JSON.stringify({
      pull_request: { number: 42, base: { sha: BASE_SHA } },
    }),
  );
  return {
    GITHUB_EVENT_PATH: eventPath,
    GITHUB_WORKSPACE: directory,
    GITHUB_REPOSITORY: "owner/repo",
    GITHUB_API_URL: "https://api.example.invalid",
    GITHUB_STEP_SUMMARY: join(directory, "summary.md"),
    GITHUB_TOKEN: "ambient-token-must-not-leak",
    "INPUT_GITHUB-TOKEN": "token",
    "INPUT_FIREWORKS-API-KEY": "key",
    "INPUT_MOCK-RESPONSES": "responses.json",
    ...overrides,
  };
}

function baseDeps(
  overrides: Partial<ActionDeps> = {},
): ActionDeps {
  return {
    sandbox: FAKE_SANDBOX,
    ensureDeps: () => true,
    ...overrides,
  };
}

describe("runAction", () => {
  it(
    "runs the CLI, prints the summary, writes the job summary and comments",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const seen: { args: readonly string[]; env: Record<string, string | undefined> }[] = [];
      const logs: string[] = [];
      const { fetchImpl, calls } = fakeFetch([]);

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: (line) => logs.push(line),
        runCli: (args, childEnv) => {
          seen.push({ args: [...args], env: childEnv });
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      const call = seen[0];
      const args = call?.args ?? [];
      expect(args).toContain("run");
      expect(args[args.indexOf("--base") + 1]).toBe(BASE_SHA);
      expect(args[args.indexOf("--head") + 1]).toBe("HEAD");
      expect(args[args.indexOf("--format") + 1]).toBe("json");
      expect(args[args.indexOf("--mock") + 1]).toBe("responses.json");

      // The child environment carries no GitHub token, no inputs and no
      // event path, and its home is a private directory, not the checkout.
      const childEnv = call?.env ?? {};
      expect(childEnv["GITHUB_TOKEN"]).toBeUndefined();
      expect(childEnv["INPUT_GITHUB-TOKEN"]).toBeUndefined();
      expect(childEnv["INPUT_FIREWORKS-API-KEY"]).toBeUndefined();
      expect(childEnv["GITHUB_EVENT_PATH"]).toBeUndefined();
      expect(childEnv["FIREWORKS_API_KEY"]).toBe("key");
      expect(childEnv["HOME"]).toBeDefined();
      expect(childEnv["HOME"]).not.toBe(directory);
      expect(childEnv["TMPDIR"]).toBe(childEnv["HOME"]);

      expect(logs).toContain(
        "1 generated, 2 pass on head, 0 verified, 0 dropped (mocked)",
      );
      expect(readFileSync(env["GITHUB_STEP_SUMMARY"] ?? "", "utf8")).toContain(
        "### TestGap",
      );

      const post = calls.find((entry) => entry.method === "POST");
      expect(post?.url).toBe(
        "https://api.example.invalid/repos/owner/repo/issues/42/comments",
      );
      expect(JSON.parse(post?.body ?? "{}")).toMatchObject({
        body: expect.stringContaining(COMMENT_MARKER) as unknown as string,
      });
    },
    30_000,
  );

  it(
    "updates its own marker comment on the second run",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const { fetchImpl, calls } = fakeFetch(
        [{ id: 99, body: `${COMMENT_MARKER}\nold report`, user: { login: "bot" } }],
        { user: { login: "bot" } },
      );

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      const patch = calls.find((entry) => entry.method === "PATCH");
      expect(patch?.url).toBe(
        "https://api.example.invalid/repos/owner/repo/issues/comments/99",
      );
      expect(calls.some((entry) => entry.method === "POST")).toBe(false);
    },
    30_000,
  );

  it(
    "falls back to the bot identity when /user is refused",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const { fetchImpl, calls } = fakeFetch(
        [
          {
            id: 7,
            body: `${COMMENT_MARKER}\nold`,
            user: { login: "github-actions[bot]", type: "Bot" },
          },
        ],
        { user: "forbidden" },
      );

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      expect(calls.some((entry) => entry.method === "PATCH")).toBe(true);
    },
    30_000,
  );

  it(
    "does not adopt another bot's marker comment when /user is refused",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const { fetchImpl, calls } = fakeFetch(
        [
          {
            id: 8,
            body: `${COMMENT_MARKER}\nold`,
            user: { login: "some-other[bot]", type: "Bot" },
          },
        ],
        { user: "forbidden" },
      );

      await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(calls.some((entry) => entry.method === "PATCH")).toBe(false);
      expect(calls.some((entry) => entry.method === "POST")).toBe(true);
    },
    30_000,
  );

  it(
    "never updates a marker comment written by someone else",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const { fetchImpl, calls } = fakeFetch(
        [
          {
            id: 5,
            body: `${COMMENT_MARKER}\nforged`,
            user: { login: "attacker", type: "User" },
          },
        ],
        { user: { login: "bot" } },
      );

      await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(calls.some((entry) => entry.method === "PATCH")).toBe(false);
      expect(calls.some((entry) => entry.method === "POST")).toBe(true);
    },
    30_000,
  );

  it(
    "fails closed without a sandbox, even for mocked runs",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const logs: string[] = [];
      let ran = false;
      const { fetchImpl, calls } = fakeFetch([]);

      const code = await runAction(env, {
        sandbox: null,
        ensureDeps: () => true,
        fetchImpl,
        log: (line) => logs.push(line),
        runCli: () => {
          ran = true;
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      expect(ran).toBe(false);
      expect(calls).toEqual([]);
      expect(logs.some((line) => line.includes("no working bubblewrap"))).toBe(
        true,
      );
      expect(readFileSync(env["GITHUB_STEP_SUMMARY"] ?? "", "utf8")).toContain(
        "did not run",
      );
    },
    30_000,
  );

  it(
    "warns and exits 0 when the run fails without a report",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory);
      const logs: string[] = [];
      const { fetchImpl, calls } = fakeFetch([]);

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: (line) => logs.push(line),
        runCli: () => ({ status: 1, stderr: "FIREWORKS_API_KEY not set" }),
      });

      expect(code).toBe(0);
      expect(logs.some((line) => line.startsWith("::warning::"))).toBe(true);
      expect(calls).toEqual([]);
    },
    30_000,
  );

  it("fails when the event is not a pull request and no dispatch inputs are given", async () => {
    const directory = makeDirectory();
    const eventPath = join(directory, "event.json");
    writeFileSync(eventPath, JSON.stringify({ ref: "refs/heads/main" }));
    const logs: string[] = [];

    const code = await runAction(
      { GITHUB_EVENT_PATH: eventPath },
      {
        ...baseDeps(),
        log: (line) => logs.push(line),
        runCli: () => ({ status: 0, stderr: "" }),
      },
    );

    expect(code).toBe(1);
    expect(
      logs.some((line) => line.includes("positive pr-number")),
    ).toBe(true);  });

  it(
    "uses the selected PR's base, head and number on a dispatch event",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory, {
        "INPUT_PR-NUMBER": "42",
        "INPUT_BASE-SHA": BASE_SHA,
        "INPUT_HEAD-SHA": HEAD_SHA,
      });
      // A workflow_dispatch event carries no pull_request block.
      writeFileSync(
        env["GITHUB_EVENT_PATH"] ?? "",
        JSON.stringify({ inputs: { pr: "42" } }),
      );
      const argsSeen: string[][] = [];
      const { fetchImpl, calls } = fakeFetch([]);

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          argsSeen.push([...args]);
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      const args = argsSeen[0] ?? [];
      expect(args[args.indexOf("--base") + 1]).toBe(BASE_SHA);
      expect(args[args.indexOf("--head") + 1]).toBe(HEAD_SHA);
      const post = calls.find((entry) => entry.method === "POST");
      expect(post?.url).toContain("/issues/42/comments");
    },
    30_000,
  );

  it(
    "accepts the underscore input names the composite wrapper sets",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory, {
        "INPUT_PR-NUMBER": undefined,
        "INPUT_BASE-SHA": undefined,
        "INPUT_HEAD-SHA": undefined,
        "INPUT_PR_NUMBER": "42",
        "INPUT_BASE_SHA": BASE_SHA,
        "INPUT_HEAD_SHA": HEAD_SHA,
        "INPUT_FIREWORKS_API_KEY": "key",
        "INPUT_GITHUB_TOKEN": "token",
      });
      writeFileSync(env["GITHUB_EVENT_PATH"] ?? "", JSON.stringify({}));
      const argsSeen: string[][] = [];
      const { fetchImpl } = fakeFetch([]);

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          argsSeen.push([...args]);
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, REPORT_JSON);
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      const args = argsSeen[0] ?? [];
      expect(args[args.indexOf("--base") + 1]).toBe(BASE_SHA);
      expect(args[args.indexOf("--head") + 1]).toBe(HEAD_SHA);
    },
    30_000,
  );

  it("rejects a dispatch pr-number that is not a positive integer", async () => {
    const directory = makeDirectory();
    const env = makeEnv(directory, {
      "INPUT_PR-NUMBER": "12;rm -rf /",
      "INPUT_BASE-SHA": BASE_SHA,
    });
    writeFileSync(env["GITHUB_EVENT_PATH"] ?? "", JSON.stringify({}));
    const logs: string[] = [];
    let ran = false;

    const code = await runAction(env, {
      ...baseDeps(),
      fetchImpl: fakeFetch([]).fetchImpl,
      log: (line) => logs.push(line),
      runCli: () => {
        ran = true;
        return { status: 0, stderr: "" };
      },
    });

    expect(code).toBe(1);
    expect(ran).toBe(false);
    expect(logs.some((line) => line.includes("positive pr-number"))).toBe(true);
  });

  it("rejects a dispatch base-sha that is not a full object id", async () => {
    const directory = makeDirectory();
    const env = makeEnv(directory, {
      "INPUT_PR-NUMBER": "42",
      "INPUT_BASE-SHA": "HEAD",
    });
    writeFileSync(env["GITHUB_EVENT_PATH"] ?? "", JSON.stringify({}));
    const logs: string[] = [];
    let ran = false;

    const code = await runAction(env, {
      ...baseDeps(),
      fetchImpl: fakeFetch([]).fetchImpl,
      log: (line) => logs.push(line),
      runCli: () => {
        ran = true;
        return { status: 0, stderr: "" };
      },
    });

    expect(code).toBe(1);
    expect(ran).toBe(false);
    expect(logs.some((line) => line.includes("base-sha"))).toBe(true);
  });
});

describe("action environment", () => {
  it("writes nothing into the analysed workspace", async () => {
    const directory = makeDirectory();
    const workspace = join(directory, "checkout");
    mkdirSync(workspace);
    const env = makeEnv(directory, { GITHUB_WORKSPACE: workspace });
    const { fetchImpl } = fakeFetch([]);

    await runAction(env, {
      ...baseDeps(),
      fetchImpl,
      log: () => {},
      runCli: (args) => {
        const out = args[args.indexOf("--out") + 1];
        if (out !== undefined) {
          writeFileSync(out, REPORT_JSON);
        }
        return { status: 0, stderr: "" };
      },
    });

    expect(existsSync(join(workspace, "report.json"))).toBe(false);
    expect(existsSync(join(workspace, "node_modules"))).toBe(false);
  });
});

describe("strict live runs", () => {
  function liveReport(generated: number, models: readonly string[]): string {
    return JSON.stringify(
      buildReportData({
        generated,
        passOnHead: generated > 0 ? 1 : 0,
        functionsMapped: 1,
        verifiedTests: [],
        dropped: 0,
        failedBaseline: 0,
        droppedTests: [],
        mocked: false,
        models,
        providerModels: models,
        truncated: 0,
        testRepairs: [],
        usageByModel: {},
        usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
        durationMs: 50,
        headResults: [],
        mutantVerdicts: [],
      }),
    );
  }

  it(
    "fails with the HTTP status and posts no comment when the model call answers 404",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory, {
        "INPUT_MOCK-RESPONSES": undefined,
        "INPUT_MODEL": "auto",
      });
      const logs: string[] = [];
      const { fetchImpl, calls } = fakeFetch([]);

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: (line) => logs.push(line),
        runCli: () => ({
          status: 1,
          stderr: 'model probe for "auto" failed: HTTP 404',
        }),
      });

      expect(code).toBe(1);
      expect(calls).toEqual([]);
      expect(logs.some((line) => line.includes("::error::") && line.includes("HTTP 404"))).toBe(true);
    },
    30_000,
  );

  it(
    "fails and posts no comment when a live run generates zero tests",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory, {
        "INPUT_MOCK-RESPONSES": undefined,
        "INPUT_MODEL": "accounts/fireworks/models/requested",
      });
      const logs: string[] = [];
      const { fetchImpl, calls } = fakeFetch([]);
      const argsSeen: string[][] = [];

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: (line) => logs.push(line),
        runCli: (args) => {
          argsSeen.push([...args]);
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(out, liveReport(0, []));
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(1);
      expect(calls).toEqual([]);
      expect(
        logs.some((line) => line.includes("zero tests") && line.includes("::error::")),
      ).toBe(true);
      const args = argsSeen[0] ?? [];
      expect(args[args.indexOf("--model") + 1]).toBe(
        "accounts/fireworks/models/requested",
      );
    },
    30_000,
  );

  it(
    "refuses a live run with no explicit model",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory, {
        "INPUT_MOCK-RESPONSES": undefined,
        "INPUT_MODEL": undefined,
      });
      delete env["TESTGAP_MODEL"];
      const logs: string[] = [];
      let ran = false;

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl: fakeFetch([]).fetchImpl,
        log: (line) => logs.push(line),
        runCli: () => {
          ran = true;
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(1);
      expect(ran).toBe(false);
      expect(logs.some((line) => line.includes("explicit model"))).toBe(true);
    },
    30_000,
  );

  it(
    "comments only the model id the provider returned, not the requested one",
    async () => {
      const directory = makeDirectory();
      const env = makeEnv(directory, {
        "INPUT_MOCK-RESPONSES": undefined,
        "INPUT_MODEL": "auto",
      });
      const { fetchImpl, calls } = fakeFetch([]);

      const code = await runAction(env, {
        ...baseDeps(),
        fetchImpl,
        log: () => {},
        runCli: (args) => {
          const out = args[args.indexOf("--out") + 1];
          if (out !== undefined) {
            writeFileSync(
              out,
              liveReport(1, ["accounts/fireworks/models/provider-returned"]),
            );
          }
          return { status: 0, stderr: "" };
        },
      });

      expect(code).toBe(0);
      const post = calls.find((entry) => entry.method === "POST");
      const body = JSON.parse(post?.body ?? "{}") as { body?: string };
      expect(body.body).toContain(
        "Model reported by the provider: `accounts/fireworks/models/provider-returned`",
      );
      expect(body.body).not.toContain("Model reported by the provider: `auto`");
      expect(body.body).not.toContain("(mocked)");
    },
    30_000,
  );
});
