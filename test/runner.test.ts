import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseReport, runTests } from "../src/runner.js";

const temporaryRoots: string[] = [];

afterEach(() => {
  while (temporaryRoots.length > 0) {
    const root = temporaryRoots.pop();
    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

function makeRoot(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "testgap-root-"));
  temporaryRoots.push(root);
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

const MATH_MODULE =
  "export function add(a: number, b: number): number {\n  return a + b;\n}\n";

const MIXED_TEST = [
  'import { describe, expect, it } from "vitest";',
  'import { add } from "../src/math.js";',
  "",
  'describe("add", () => {',
  '  it("adds", () => {',
  "    expect(add(1, 2)).toBe(3);",
  "  });",
  "",
  '  it("is wrong on purpose", () => {',
  "    expect(add(1, 2)).toBe(4);",
  "  });",
  "});",
  "",
].join("\n");

describe("parseReport", () => {
  it("flattens suites into per-test results with relative paths", () => {
    const raw = JSON.stringify({
      testResults: [
        {
          name: "/tmp/work/.testgap/a.testgap.test.ts",
          status: "passed",
          assertionResults: [
            { fullName: "a > works", status: "passed", duration: 2 },
            { fullName: "a > fails", status: "failed", failureMessages: ["boom"] },
            { fullName: "a > skipped", status: "skipped" },
          ],
        },
      ],
    });

    const { results, collectionErrors } = parseReport(raw, "/tmp/work");

    expect(collectionErrors).toEqual([]);
    expect(results).toEqual([
      {
        file: ".testgap/a.testgap.test.ts",
        name: "a > works",
        status: "passed",
        durationMs: 2,
        failureMessages: [],
      },
      {
        file: ".testgap/a.testgap.test.ts",
        name: "a > fails",
        status: "failed",
        durationMs: 0,
        failureMessages: ["boom"],
      },
      {
        file: ".testgap/a.testgap.test.ts",
        name: "a > skipped",
        status: "skipped",
        durationMs: 0,
        failureMessages: [],
      },
    ]);
  });

  it("reports a suite that produced no results as a collection error", () => {
    const raw = JSON.stringify({
      testResults: [
        {
          name: "/tmp/work/.testgap/broken.testgap.test.ts",
          status: "failed",
          message: "Error: boom at collection",
          assertionResults: [],
        },
      ],
    });

    const { results, collectionErrors } = parseReport(raw, "/tmp/work");

    expect(results).toEqual([]);
    expect(collectionErrors).toEqual([
      {
        file: ".testgap/broken.testgap.test.ts",
        message: "Error: boom at collection",
      },
    ]);
  });
});

describe("runTests", () => {
  it(
    "reports per-test pass and fail from a temporary copy",
    () => {
      const root = makeRoot({
        "src/math.ts": MATH_MODULE,
        ".testgap/mixed.testgap.test.ts": MIXED_TEST,
      });

      const report = runTests(root, [".testgap/mixed.testgap.test.ts"], {
        allowUnsandboxed: true,
      });

      expect(report.timedOut).toBe(false);
      expect(report.passed).toBe(1);
      expect(report.failed).toBe(1);
      expect(report.ok).toBe(false);
      expect(report.collectionErrors).toEqual([]);
      expect(
        report.results.map((entry) => [entry.name, entry.status]),
      ).toEqual([
        ["add adds", "passed"],
        ["add is wrong on purpose", "failed"],
      ]);
      expect(report.results.every((entry) =>
        entry.file === ".testgap/mixed.testgap.test.ts",
      )).toBe(true);

      // The analysed tree stays clean: nothing from Vitest lands in it.
      expect(existsSync(join(root, "vitest-report.json"))).toBe(false);
      expect(existsSync(join(root, "node_modules"))).toBe(false);
      expect(existsSync(join(root, ".vitest"))).toBe(false);
    },
    60_000,
  );

  it(
    "stops at the timeout and says so",
    () => {
      const root = makeRoot({
        "src/math.ts": MATH_MODULE,
        ".testgap/mixed.testgap.test.ts": MIXED_TEST,
      });

      const report = runTests(root, [".testgap/mixed.testgap.test.ts"], {
        timeoutMs: 1,
        allowUnsandboxed: true,
      });

      expect(report.timedOut).toBe(true);
      expect(report.results).toEqual([]);
      expect(report.ok).toBe(false);
    },
    60_000,
  );

  it(
    "reports a file that throws at collection even when another file passes",
    () => {
      const root = makeRoot({
        "src/math.ts": MATH_MODULE,
        ".testgap/healthy.testgap.test.ts": [
          'import { expect, it } from "vitest";',
          'it("passes", () => {',
          "  expect(1).toBe(1);",
          "});",
          "",
        ].join("\n"),
        ".testgap/broken.testgap.test.ts":
          'throw new Error("boom at collection");\n',
      });

      const report = runTests(
        root,
        [
          ".testgap/healthy.testgap.test.ts",
          ".testgap/broken.testgap.test.ts",
        ],
        { allowUnsandboxed: true },
      );

      expect(report.passed).toBe(1);
      expect(report.collectionErrors).toHaveLength(1);
      expect(report.collectionErrors[0]?.file).toBe(
        ".testgap/broken.testgap.test.ts",
      );
      expect(report.ok).toBe(false);
      expect(report.exitCode).not.toBe(0);
    },
    60_000,
  );
});
