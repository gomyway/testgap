import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseUnifiedDiff } from "../src/diff.js";
import {
  changedFunctions,
  extractFunctions,
  intersectsRanges,
} from "../src/functions.js";

const fixtureRoot = fileURLToPath(new URL("../fixtures/basic/head", import.meta.url));
const fixtureDiff = readFileSync(
  new URL("../fixtures/basic/pr.diff", import.meta.url),
  "utf8",
);

describe("changedFunctions on the basic fixture PR", () => {
  it("maps the changed ranges to the exported functions they touch", () => {
    const functions = changedFunctions(fixtureRoot, parseUnifiedDiff(fixtureDiff));

    expect(functions.map((func) => func.id)).toEqual([
      "src/coupon.ts#parseCoupon",
      "src/price.ts#applyDiscount",
      "src/util.ts#clamp",
    ]);
    expect(functions.map((func) => func.kind)).toEqual([
      "function",
      "function",
      "function",
    ]);
  });

  it("ignores the added test file", () => {
    const functions = changedFunctions(fixtureRoot, parseUnifiedDiff(fixtureDiff));

    expect(functions.some((func) => func.file.endsWith(".test.ts"))).toBe(false);
  });
});

describe("extractFunctions", () => {
  it("finds exported function declarations, arrow consts and class methods", () => {
    const source = [
      "export function plain(a: number): number {",
      "  return a;",
      "}",
      "",
      "export const arrow = (a: number): number => a + 1;",
      "",
      "export class Counter {",
      "  increment(by: number): number {",
      "    return by;",
      "  }",
      "}",
      "",
      "function hidden(): void {}",
      "",
      "const notExported = () => 1;",
      "",
    ].join("\n");

    const functions = extractFunctions("src/sample.ts", source);

    expect(functions.map((func) => func.id)).toEqual([
      "src/sample.ts#plain",
      "src/sample.ts#arrow",
      "src/sample.ts#Counter.increment",
    ]);
    expect(functions.map((func) => func.kind)).toEqual([
      "function",
      "arrow",
      "method",
    ]);
  });

  it("does not report non-exported declarations", () => {
    const source = "function hidden(): void {}\n";

    expect(extractFunctions("src/sample.ts", source)).toEqual([]);
  });
});

describe("intersectsRanges", () => {
  const func = {
    id: "src/sample.ts#f",
    file: "src/sample.ts",
    name: "f",
    kind: "function" as const,
    className: null,
    startLine: 5,
    endLine: 10,
  };

  it("detects overlap and separation", () => {
    expect(intersectsRanges(func, [{ start: 10, end: 12 }])).toBe(true);
    expect(intersectsRanges(func, [{ start: 1, end: 4 }])).toBe(false);
    expect(intersectsRanges(func, [])).toBe(false);
  });
});
