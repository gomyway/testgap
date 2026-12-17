import { describe, expect, it } from "vitest";
import { dropLast } from "../src/dropLast.js";

describe("dropLast", () => {
  it("drops the last n items", () => {
    expect(dropLast([1, 2, 3, 4, 5], 2)).toStrictEqual([1, 2, 3]);
  });

  it("drops all items when n equals the length", () => {
    expect(dropLast([1, 2, 3], 3)).toStrictEqual([]);
  });

  it("drops everything when n exceeds the length", () => {
    expect(dropLast([1, 2, 3], 10)).toStrictEqual([]);
  });

  it("rounds fractional n up", () => {
    expect(dropLast([1, 2, 3, 4, 5], 1.5)).toStrictEqual([1, 2, 3]);
    expect(dropLast([1, 2, 3, 4, 5], 0.1)).toStrictEqual([1, 2, 3, 4]);
  });

  it("returns a clone when n is 0", () => {
    const input = [1, 2, 3];
    const result = dropLast(input, 0);
    expect(result).toStrictEqual([1, 2, 3]);
    expect(result).not.toBe(input);
  });

  it("returns a clone when n is negative", () => {
    const input = [1, 2, 3];
    const result = dropLast(input, -2);
    expect(result).toStrictEqual([1, 2, 3]);
    expect(result).not.toBe(input);
  });

  it("returns a clone when n is NaN", () => {
    const input = [1, 2, 3];
    const result = dropLast(input, Number.NaN);
    expect(result).toStrictEqual([1, 2, 3]);
    expect(result).not.toBe(input);
  });

  it("works on readonly arrays and empty arrays", () => {
    const input: readonly number[] = [1, 2];
    expect(dropLast(input, 1)).toStrictEqual([1]);
    expect(dropLast([], 3)).toStrictEqual([]);
    expect(dropLast([], 0)).toStrictEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [1, 2, 3, 4];
    dropLast(input, 2);
    expect(input).toStrictEqual([1, 2, 3, 4]);
  });

  it("supports data-last invocation", () => {
    expect(dropLast(2)([1, 2, 3, 4, 5])).toStrictEqual([1, 2, 3]);
    expect(dropLast(0)([1, 2, 3])).toStrictEqual([1, 2, 3]);
  });
});
