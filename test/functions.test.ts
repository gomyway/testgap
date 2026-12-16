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
      "src/sample.ts#notExported",
    ]);
    expect(functions.map((func) => func.kind)).toEqual([
      "function",
      "arrow",
      "method",
      "arrow",
    ]);
  });

  it("maps generic, async and unexported arrow consts", () => {
    const source = [
      "export const exportedGeneric = <T>(...sources: Array<Partial<T> | undefined>): T => {",
      "  return sources[0] as T;",
      "};",
      "",
      "const deepMergeInternal = <T>(isRoot: boolean, ...sources: Array<Partial<T> | undefined>): T => {",
      "  return sources[0] as T;",
      "};",
      "",
      "const load = async (id: string): Promise<string> => {",
      "  return id;",
      "};",
      "",
      "function hidden(): void {}",
      "",
    ].join("\n");

    const functions = extractFunctions("src/merge.ts", source);

    expect(functions.map((func) => func.id)).toEqual([
      "src/merge.ts#exportedGeneric",
      "src/merge.ts#deepMergeInternal",
      "src/merge.ts#load",
    ]);
    expect(functions.every((func) => func.kind === "arrow")).toBe(true);
  });

  it("does not report non-exported function declarations", () => {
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
