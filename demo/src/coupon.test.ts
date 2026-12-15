import { describe, expect, it } from "vitest";
import { couponPercent, parseCoupon } from "./coupon.js";

describe("couponPercent", () => {
  it("returns the stored percentage", () => {
    expect(couponPercent({ code: "SAVE", percent: 20 })).toBe(20);
  });
});

describe("parseCoupon", () => {
  it("parses a CODE:PERCENT coupon", () => {
    expect(parseCoupon("SAVE:20")).toEqual({ code: "SAVE", percent: 20 });
  });

  it("returns null for malformed input", () => {
    expect(parseCoupon("not-a-coupon")).toBeNull();
  });
});
