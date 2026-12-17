import { describe, expect, it } from "vitest";
import { orderRuleComparer } from "../src/internal/purryOrderRules.js";

describe("orderRuleComparer", () => {
  it("orders ascending with a simple projection", () => {
    const compare = orderRuleComparer<{ value: number }>(
      (item: { value: number }) => item.value,
    );

    expect(compare({ value: 1 }, { value: 2 })).toBe(-1);
    expect(compare({ value: 2 }, { value: 1 })).toBe(1);
    expect(compare({ value: 1 }, { value: 1 })).toBe(0);
  });

  it("orders ascending with an explicit asc tuple rule", () => {
    const compare = orderRuleComparer<{ value: number }>([
      (item: { value: number }) => item.value,
      "asc",
    ] as const);

    expect(compare({ value: 1 }, { value: 2 })).toBe(-1);
    expect(compare({ value: 2 }, { value: 1 })).toBe(1);
    expect(compare({ value: 1 }, { value: 1 })).toBe(0);
  });

  it("orders descending with a desc tuple rule", () => {
    const compare = orderRuleComparer<{ value: number }>([
      (item: { value: number }) => item.value,
      "desc",
    ] as const);

    expect(compare({ value: 1 }, { value: 2 })).toBe(1);
    expect(compare({ value: 2 }, { value: 1 })).toBe(-1);
    expect(compare({ value: 1 }, { value: 1 })).toBe(0);
  });

  it("uses secondary and further rules to break ties", () => {
    type Row = { a: number; b: number; c: number };
    const compare = orderRuleComparer<Row>(
      (row: Row) => row.a,
      [(row: Row) => row.b, "desc"] as const,
      (row: Row) => row.c,
    );

    expect(compare({ a: 1, b: 2, c: 3 }, { a: 2, b: 1, c: 0 })).toBe(-1);
    expect(compare({ a: 1, b: 2, c: 3 }, { a: 1, b: 1, c: 0 })).toBe(-1);
    expect(compare({ a: 1, b: 2, c: 3 }, { a: 1, b: 2, c: 1 })).toBe(1);
    expect(compare({ a: 1, b: 2, c: 3 }, { a: 1, b: 2, c: 3 })).toBe(0);
  });

  it("returns 0 when all compared values are equal and there is no next rule", () => {
    const compare = orderRuleComparer<{ value: string }>(
      (item: { value: string }) => item.value,
    );

    expect(compare({ value: "same" }, { value: "same" })).toBe(0);
  });

  it("supports projections returning strings", () => {
    const compare = orderRuleComparer<{ name: string }>(
      (item: { name: string }) => item.name,
    );

    expect(compare({ name: "alpha" }, { name: "beta" })).toBe(-1);
    expect(compare({ name: "beta" }, { name: "alpha" })).toBe(1);
  });

  it("calls the projection for both compared items", () => {
    const seen: number[] = [];
    const compare = orderRuleComparer<number>((value: number) => {
      seen.push(value);
      return value;
    });

    expect(compare(1, 2)).toBe(-1);
    expect(seen).toEqual([1, 2]);
  });

  it("throws when an invalid direction is supplied at runtime", () => {
    const invalidRule = [
      (value: number) => value,
      "sideways",
    ] as unknown as readonly [(value: number) => number, "asc"];
    const compare = orderRuleComparer<number>(invalidRule);

    expect(() => compare(1, 2)).toThrow(TypeError);
  });
});
