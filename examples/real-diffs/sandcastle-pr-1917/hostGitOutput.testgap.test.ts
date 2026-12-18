import { execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { Cause, Effect, Exit } from "effect";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hostGitOutput } from "../src/hostGit.js";
import { HostGitError } from "../src/errors.js";

const exec = promisify(execFile);

let repo: string;
let emptyDir: string;

beforeAll(async () => {
  repo = mkdtempSync(path.join(tmpdir(), "hostgit-test-"));
  emptyDir = mkdtempSync(path.join(tmpdir(), "hostgit-empty-"));
  await exec("git", ["init", "--initial-branch=main"], { cwd: repo });
  await exec("git", ["config", "user.email", "test@localhost"], { cwd: repo });
  await exec("git", ["config", "user.name", "Test"], { cwd: repo });
  await exec("git", ["commit", "--allow-empty", "-m", "initial"], {
    cwd: repo,
  });
});

afterAll(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(emptyDir, { recursive: true, force: true });
});

describe("hostGitOutput", () => {
  it("succeeds with stdout and stderr for a normal command", async () => {
    const result = await Effect.runPromise(
      hostGitOutput(["rev-parse", "--is-inside-work-tree"], repo),
    );
    expect(result.stdout.trim()).toBe("true");
    expect(result.stderr).toBe("");
  });

  it("returns the commit hash for a repository with commits", async () => {
    const result = await Effect.runPromise(
      hostGitOutput(["rev-parse", "HEAD"], repo),
    );
    expect(result.stdout.trim()).toMatch(/^[0-9a-f]{40}$/);
  });

  it("fails with HostGitError when git exits non-zero", async () => {
    const error = await Effect.runPromiseExit(
      hostGitOutput(["rev-parse", "does-not-exist"], repo),
    );
    if (!Exit.isFailure(error)) {
      throw new Error("expected a failure");
    }
    const cause = Cause.failureOption(error.cause);
    expect(cause._tag).toBe("Some");
    if (cause._tag === "Some") {
      expect(cause.value).toBeInstanceOf(HostGitError);
      expect(cause.value.message).not.toBe("");
      expect(cause.value.args).toEqual(["rev-parse", "does-not-exist"]);
    }
  });

  it("fails when git cannot be found on PATH", async () => {
    const error = await Effect.runPromiseExit(
      hostGitOutput(["status"], repo, { env: { PATH: emptyDir } }),
    );
    expect(Exit.isFailure(error)).toBe(true);
    if (Exit.isFailure(error)) {
      const cause = Cause.failureOption(error.cause);
      if (cause._tag === "Some") {
        expect(cause.value).toBeInstanceOf(HostGitError);
        expect(cause.value.message).toContain("git was not found");
      }
    }
  });

  it("passes extra environment variables to git", async () => {
    const result = await Effect.runPromise(
      hostGitOutput(["config", "--get", "hostgit.testkey"], repo, {
        env: {
          GIT_CONFIG_COUNT: "1",
          GIT_CONFIG_KEY_0: "hostgit.testkey",
          GIT_CONFIG_VALUE_0: "from-env",
        },
      }),
    );
    expect(result.stdout.trim()).toBe("from-env");
  });

  it("writes input to git's stdin", async () => {
    const result = await Effect.runPromise(
      hostGitOutput(["hash-object", "--stdin"], repo, { input: "hello\n" }),
    );
    expect(result.stdout.trim()).toMatch(/^[0-9a-f]{40}$/);
  });

  it("fails when the working directory is not a git repository", async () => {
    const notARepo = mkdtempSync(path.join(tmpdir(), "hostgit-norepo-"));
    try {
      const error = await Effect.runPromiseExit(
        hostGitOutput(["status"], notARepo),
      );
      expect(Exit.isFailure(error)).toBe(true);
    } finally {
      rmSync(notARepo, { recursive: true, force: true });
    }
  });

  it("runs in the C locale regardless of the caller's environment", async () => {
    const result = await Effect.runPromise(
      hostGitOutput(["version"], repo, { env: { LC_ALL: "fr_FR.UTF-8" } }),
    );
    expect(result.stdout).toMatch(/^git version \d/);
  });
});
