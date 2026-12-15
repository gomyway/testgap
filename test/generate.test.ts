import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { extractFunctions, type ChangedFunction } from "../src/functions.js";
import {
  buildPrompt,
  generateTests,
  generatedTestPath,
  importSpecifierFor,
  resolveTestPaths,
  stripFences,
} from "../src/generate.js";
import type { ChatOptions, LlmResult } from "../src/llm.js";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const fixtureRoot = fileURLToPath(new URL("../fixtures/basic/head", import.meta.url));

const temporaryRoots: string[] = [];

afterEach(() => {
  while (temporaryRoots.length > 0) {
    const root = temporaryRoots.pop();
    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
  rmSync(join(fixtureRoot, ".testgap"), { recursive: true, force: true });
  rmSync(join(repoRoot, ".testgap"), { recursive: true, force: true });
});

/** Creates a throwaway project inside the repository so vitest types resolve. */
function makeRoot(files: Record<string, string>): string {
  mkdirSync(join(repoRoot, ".testgap"), { recursive: true });
  const root = mkdtempSync(join(repoRoot, ".testgap", "tmp-"));
  temporaryRoots.push(root);
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

function validTestFor(name: string, specifier: string): string {
  return [
    'import { describe, expect, it } from "vitest";',
    `import { ${name} } from "${specifier}";`,
    "",
    `describe("${name}", () => {`,
    '  it("is callable", () => {',
    `    expect(typeof ${name}).toBe("function");`,
    "  });",
    "});",
    "",
  ].join("\n");
}

function mockChat(
  build: (callIndex: number, prompt: string) => string,
  finishReason: string | null = "stop",
): (options: ChatOptions) => Promise<LlmResult> {
  let calls = 0;
  return async (options: ChatOptions) => {
    const prompt =
      options.messages[options.messages.length - 1]?.content ?? "";
    calls += 1;
    return {
      text: build(calls, prompt),
      model: "mock-model",
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      ms: 0,
      finishReason,
    };
  };
}

function describeFunction(prompt: string): { name: string; specifier: string } {
  const name = /Function under test: `([^`]+)`/.exec(prompt)?.[1] ?? "";
  const specifier = /Import the function from "([^"]+)"/.exec(prompt)?.[1] ?? "";
  return { name, specifier };
}

describe("stripFences", () => {
  it("unwraps a fenced TypeScript answer", () => {
    const fenced = '```ts\nimport { it } from "vitest";\nit("x", () => {});\n```';

    expect(stripFences(fenced)).toBe(
      'import { it } from "vitest";\nit("x", () => {});',
    );
  });

  it("leaves raw content untouched", () => {
    expect(stripFences("const x = 1;\n")).toBe("const x = 1;");
  });
});

describe("generatedTestPath", () => {
  const make = (id: string, name: string): ChangedFunction => ({
    id,
    file: `${id.split("#")[0] ?? ""}`,
    name,
    kind: "function",
    className: null,
    startLine: 1,
    endLine: 3,
  });

  it("uses the function name when it is unique", () => {
    const func = make("src/price.ts#applyDiscount", "applyDiscount");

    expect(generatedTestPath(func)).toBe(
      ".testgap/applyDiscount.testgap.test.ts",
    );
  });

  it("gives same-named functions in different modules distinct files", () => {
    const alpha = make("src/alpha.ts#calculate", "calculate");
    const beta = make("src/beta.ts#calculate", "calculate");

    const paths = resolveTestPaths([alpha, beta]);

    expect(paths.get(alpha.id)).not.toBe(paths.get(beta.id));
    expect(paths.size).toBe(2);
    for (const path of paths.values()) {
      expect(path.endsWith(".testgap.test.ts")).toBe(true);
    }
  });
});

describe("importSpecifierFor", () => {
  it("points from .testgap back at the module", () => {
    const func: ChangedFunction = {
      id: "src/price.ts#applyDiscount",
      file: "src/price.ts",
      name: "applyDiscount",
      kind: "function",
      className: null,
      startLine: 14,
      endLine: 20,
    };

    expect(
      importSpecifierFor(func, ".testgap/applyDiscount.testgap.test.ts"),
    ).toBe("../src/price.js");
  });
});

describe("buildPrompt", () => {
  it("includes the module source, the function span and the import rule", () => {
    const func: ChangedFunction = {
      id: "src/price.ts#applyDiscount",
      file: "src/price.ts",
      name: "applyDiscount",
      kind: "function",
      className: null,
      startLine: 14,
      endLine: 20,
    };
    const source = [
      "export function applyDiscount(total: number, percent: number): number {",
      "  return total;",
      "}",
      "",
    ].join("\n");

    const messages = buildPrompt(
      func,
      source,
      "../src/price.js",
      ".testgap/applyDiscount.testgap.test.ts",
      'import { it } from "vitest";',
    );
    const prompt = messages[1]?.content ?? "";

    expect(prompt).toContain(source);
    expect(prompt).toContain("applyDiscount");
    expect(prompt).toContain('Import the function from "../src/price.js"');
    expect(prompt).toContain("Never mock the function under test");
    expect(prompt).toContain("Style sample");
  });
});

describe("generateTests", () => {
  it(
    "writes one type-checking file per untested fixture function",
    async () => {
      const functions = [
        ...extractFunctions(
          "src/price.ts",
          readFileSync(join(fixtureRoot, "src/price.ts"), "utf8"),
        ).filter((func) => func.name === "applyDiscount"),
        ...extractFunctions(
          "src/coupon.ts",
          readFileSync(join(fixtureRoot, "src/coupon.ts"), "utf8"),
        ).filter((func) => func.name === "parseCoupon"),
      ];

      const report = await generateTests(fixtureRoot, functions, {
        chat: mockChat((_call, prompt) => {
          const { name, specifier } = describeFunction(prompt);
          return validTestFor(name, specifier);
        }),
      });

      expect(report.failures).toEqual([]);
      expect(report.generated.map((entry) => entry.path).sort()).toEqual([
        ".testgap/applyDiscount.testgap.test.ts",
        ".testgap/parseCoupon.testgap.test.ts",
      ]);
      for (const entry of report.generated) {
        expect(entry.attempts).toBe(1);
        expect(existsSync(join(fixtureRoot, entry.path))).toBe(true);
      }
    },
    60_000,
  );

  it(
    "repairs once with the compiler error and then keeps the fixed file",
    async () => {
      const root = makeRoot({
        "src/alpha.ts":
          "export function add(a: number, b: number): number {\n  return a + b;\n}\n",
      });
      const [func] = extractFunctions(
        "src/alpha.ts",
        "export function add(a: number, b: number): number {\n  return a + b;\n}\n",
      );
      expect(func).toBeDefined();

      const prompts: string[] = [];
      let captured = { name: "", specifier: "" };
      const chat = mockChat((call, prompt) => {
        prompts.push(prompt);
        if (call === 1) {
          captured = describeFunction(prompt);
          return `import { ${captured.name} } from "${captured.specifier}";\nexport const broken: number = "not a number";\n`;
        }
        return validTestFor(captured.name, captured.specifier);
      });

      const report = await generateTests(root, [func as ChangedFunction], {
        chat,
      });

      expect(report.failures).toEqual([]);
      expect(report.generated[0]?.attempts).toBe(2);
      const repairPrompt = prompts[1] ?? "";
      expect(repairPrompt).toContain("did not type-check");
      expect(repairPrompt).toContain("Compiler output");
      expect(repairPrompt).toMatch(/TS\d+/);
    },
    60_000,
  );

  it(
    "removes the file and reports a function that never type-checks",
    async () => {
      const source =
        "export function add(a: number, b: number): number {\n  return a + b;\n}\n";
      const root = makeRoot({ "src/alpha.ts": source });
      const [func] = extractFunctions("src/alpha.ts", source);
      expect(func).toBeDefined();

      const report = await generateTests(root, [func as ChangedFunction], {
        chat: mockChat(() => "export const broken: number = \"nope\";\n"),
      });

      expect(report.generated).toEqual([]);
      expect(report.failures).toHaveLength(1);
      expect(report.failures[0]?.reason).toBe("compile");
      expect(report.failures[0]?.error).toMatch(/TS\d+/);
      expect(existsSync(join(root, ".testgap/add.testgap.test.ts"))).toBe(false);
    },
    60_000,
  );

  it(
    "reports a truncated response with its own reason and keeps model and usage",
    async () => {
      const source =
        "export function add(a: number, b: number): number {\n  return a + b;\n}\n";
      const root = makeRoot({ "src/alpha.ts": source });
      const [func] = extractFunctions("src/alpha.ts", source);
      expect(func).toBeDefined();
      let seenMaxTokens: number | undefined;

      const chat = mockChat(() => "import { it } from \"vitest\";\n", "length");
      const report = await generateTests(root, [func as ChangedFunction], {
        chat: async (options) => {
          seenMaxTokens = options.maxTokens;
          return chat(options);
        },
      });

      expect(report.generated).toEqual([]);
      expect(report.failures).toHaveLength(1);
      expect(report.failures[0]?.reason).toBe("truncated");
      expect(report.failures[0]?.error).toContain("truncated");
      expect(report.models).toEqual(["mock-model"]);
      expect(report.usage.totalTokens).toBe(2);
      expect(seenMaxTokens).toBeGreaterThanOrEqual(4096);
      expect(existsSync(join(root, ".testgap/add.testgap.test.ts"))).toBe(false);
    },
    60_000,
  );

  it(
    "writes distinct files for same-named functions in different modules",
    async () => {
      const alpha = "export function calculate(value: number): number {\n  return value * 2;\n}\n";
      const beta = "export function calculate(value: number): number {\n  return value + 1;\n}\n";
      const root = makeRoot({
        "src/alpha.ts": alpha,
        "src/beta.ts": beta,
      });
      const functions = [
        ...extractFunctions("src/alpha.ts", alpha),
        ...extractFunctions("src/beta.ts", beta),
      ];
      expect(functions).toHaveLength(2);

      const report = await generateTests(root, functions, {
        chat: mockChat((_call, prompt) => {
          const { name, specifier } = describeFunction(prompt);
          return validTestFor(name, specifier);
        }),
      });

      expect(report.failures).toEqual([]);
      expect(report.generated).toHaveLength(2);
      const paths = report.generated.map((entry) => entry.path);
      expect(new Set(paths).size).toBe(2);
      for (const path of paths) {
        expect(existsSync(join(root, path))).toBe(true);
      }
    },
    60_000,
  );
});
