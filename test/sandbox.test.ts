import { describe, expect, it } from "vitest";
import { bwrapInvocation, sandboxEnv } from "../src/sandbox.js";

describe("bwrapInvocation", () => {
  it("unshares every namespace and clears the environment", () => {
    const args = bwrapInvocation("/work", "/usr/bin/node", ["cli.js"], [
      "/usr",
    ]);

    expect(args).toContain("--unshare-all");
    expect(args).toContain("--clearenv");
    expect(args).toContain("--new-session");
  });

  it("does not bind the whole host root", () => {
    const args = bwrapInvocation("/work", "/usr/bin/node", [], ["/usr"]);

    expect(args).not.toContain("/");
    expect(args).toEqual(
      expect.arrayContaining(["--ro-bind", "/usr", "/usr"]),
    );
  });

  it("makes the workspace the only writable tree", () => {
    const args = bwrapInvocation("/work", "/usr/bin/node", [], []);

    expect(args).toEqual(
      expect.arrayContaining(["--bind", "/work", "/work"]),
    );
    expect(args).toContain("--chdir");
    expect(args.filter((arg) => arg === "--bind")).toHaveLength(1);
  });

  it("supplies a loopback-only hosts file", () => {
    const args = bwrapInvocation("/work", "/usr/bin/node", [], []);

    expect(args).toEqual(
      expect.arrayContaining(["--ro-bind", expect.any(String), "/etc/hosts"]),
    );
    const hostsPath = args[args.indexOf("/etc/hosts") - 1] ?? "";
    expect(hostsPath.length).toBeGreaterThan(0);
  });

  it("passes the command after the sandbox setup", () => {
    const args = bwrapInvocation("/work", "/usr/bin/node", ["a.js"], []);

    expect(args.slice(-2)).toEqual(["/usr/bin/node", "a.js"]);
  });
});

describe("sandboxEnv", () => {
  it("carries no credentials or runner paths", () => {
    const env = sandboxEnv("/work");

    expect(Object.keys(env).sort()).toEqual([
      "CI",
      "HOME",
      "LANG",
      "PATH",
      "TMPDIR",
      "TZ",
    ]);
    expect(env["HOME"]).toBe("/work");
    expect(JSON.stringify(env)).not.toMatch(/TOKEN|KEY|GITHUB|INPUT_/);
  });
});
