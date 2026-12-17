import { describe, expect, it } from "vitest";
import { countBy } from "../src/countBy.js";

describe("countBy", () => {
  it("counts elements by category (data-first)", () => {
    expect(
      countBy(["a", "b", "c", "B", "A", "a"], (value) =>
        value.toLowerCase(),
      ),
    ).toEqual({ a: 3, b: 2, c: 1 });
  });

  it("counts elements by category (data-last)", () => {
    expect(
      countBy((value: string) => value.toLowerCase())([
        "a",
        "b",
        "c",
        "B",
        "A",
        "a",
      ]),
    ).toEqual({ a: 3, b: 2, c: 1 });
  });

  it("returns an empty object for an empty array", () => {
    expect(countBy([], (value: number) => value)).toEqual({});
  });

  it("skips elements whose category is undefined", () => {
    expect(
      countBy([1, 2, 3, 4, 5], (value) =>
        value % 2 === 0 ? "even" : undefined,
      ),
    ).toEqual({ even: 2 });
  });

  it("passes the value, index, and full array to the callback", () => {
    const seen: Array<[string, number, readonly string[]]> = [];
    const data = ["x", "y", "z"];

    const result = countBy(data, (value, index, array) => {
      seen.push([value, index, array]);
      return value;
    });

    expect(result).toEqual({ x: 1, y: 1, z: 1 });
    expect(seen).toEqual([
      ["x", 0, data],
      ["y", 1, data],
      ["z", 2, data],
    ]);
  });

  it("shares counts between categories that map to the same property key", () => {
    expect(countBy([1, "1", 1, "1"], (value) => value)).toEqual({ "1": 4 });
  });

  it("counts categories that collide with Object.prototype members", () => {
    const result = countBy(["a", "b"], () => "toString");

    expect(Object.prototype.hasOwnProperty.call(result, "toString")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(result, "toString")?.value).toBe(2);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
  });

  it("counts the __proto__ category as a regular own property", () => {
    const result = countBy(["a", "b"], () => "__proto__");

    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(
      true,
    );
    expect(Object.getOwnPropertyDescriptor(result, "__proto__")?.value).toBe(2);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
  });

  it("returns an object with the standard Object prototype", () => {
    const result = countBy(["a"], (value) => value);

    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(result instanceof Object).toBe(true);
    expect(typeof result.hasOwnProperty).toBe("function");
  });
});
