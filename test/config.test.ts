import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL, modelId } from "../src/config.js";

describe("modelId", () => {
  it("returns the default when TESTGAP_MODEL is unset", () => {
    const saved = process.env["TESTGAP_MODEL"];
    delete process.env["TESTGAP_MODEL"];
    try {
      expect(modelId()).toBe(DEFAULT_MODEL);
      expect(DEFAULT_MODEL.startsWith("accounts/fireworks/models/")).toBe(true);
    } finally {
      if (saved !== undefined) {
        process.env["TESTGAP_MODEL"] = saved;
      }
    }
  });

  it("honours TESTGAP_MODEL", () => {
    const saved = process.env["TESTGAP_MODEL"];
    process.env["TESTGAP_MODEL"] = "accounts/fireworks/models/other";
    try {
      expect(modelId()).toBe("accounts/fireworks/models/other");
    } finally {
      if (saved === undefined) {
        delete process.env["TESTGAP_MODEL"];
      } else {
        process.env["TESTGAP_MODEL"] = saved;
      }
    }
  });
});
