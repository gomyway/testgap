import { describe, expect, it } from "vitest";
import { applyDiscount, cartTotal, lineTotal } from "./price.js";

describe("lineTotal", () => {
  it("multiplies unit price by quantity", () => {
    expect(lineTotal({ unitPrice: 2.5, quantity: 4 })).toBe(10);
  });
});

describe("cartTotal", () => {
  it("sums the lines", () => {
    expect(
      cartTotal([
        { unitPrice: 2, quantity: 1 },
        { unitPrice: 3.5, quantity: 2 },
      ]),
    ).toBe(9);
  });
});

describe("applyDiscount", () => {
  it("discounts and rounds to cents", () => {
    expect(applyDiscount(19.99, 10)).toBe(17.99);
  });

  it("rejects out-of-range percentages", () => {
    expect(() => applyDiscount(10, 150)).toThrow(RangeError);
  });
});
