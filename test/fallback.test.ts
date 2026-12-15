import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  CANONICAL_RECORDING_URL,
  canonicalBannerText,
  classifyRunResponse,
  fallbackReason,
} from "../web/fallback.js";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

function loadCanonical(): {
  source: string;
  recordedAt: string;
  model: string;
  runLog: { model: string; tokens: number };
} {
  return JSON.parse(
    readFileSync(join(repoRoot, "web/recordings/pr-867.json"), "utf8"),
  ) as {
    source: string;
    recordedAt: string;
    model: string;
    runLog: { model: string; tokens: number };
  };
}

describe("fallbackReason", () => {
  it("reports no key when the key is missing", () => {
    expect(fallbackReason({ keyPresent: false })).toBe("no key");
  });

  it("reports key rejected on 401, 403 or a provider auth error", () => {
    expect(fallbackReason({ keyPresent: true, status: 401 })).toBe("key rejected");
    expect(fallbackReason({ keyPresent: true, status: 403 })).toBe("key rejected");
    expect(
      fallbackReason({ keyPresent: true, providerAuthError: true }),
    ).toBe("key rejected");
  });

  it("returns null when a key is present and accepted", () => {
    expect(fallbackReason({ keyPresent: true, status: 202 })).toBeNull();
  });
});

describe("classifyRunResponse", () => {
  it("falls back with no key when the backend reports a missing key", async () => {
    const response = new Response(
      JSON.stringify({ fallback: true, reason: "no key" }),
      { status: 200, headers: { "content-type": "application/json" } },
    );

    const decision = classifyRunResponse(response.status, await response.json());

    expect(decision).toEqual({ fallback: true, reason: "no key" });
  });

  it("falls back with key rejected on 401 and 403 responses", () => {
    expect(classifyRunResponse(401, null)).toEqual({
      fallback: true,
      reason: "key rejected",
    });
    expect(classifyRunResponse(403, { message: "Forbidden" })).toEqual({
      fallback: true,
      reason: "key rejected",
    });
  });

  it("keeps the live path when a run was accepted", () => {
    expect(classifyRunResponse(202, { id: 7, url: "about:blank" })).toEqual({
      fallback: false,
    });
  });
});

describe("canonical fallback", () => {
  it("plays the live ky PR 867 recording with the required banner", async () => {
    const recording = loadCanonical();
    expect(recording.source).toBe("live");
    expect(recording.runLog.model).toBe("glm-5p3");

    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url) === CANONICAL_RECORDING_URL) {
        return new Response(JSON.stringify(recording), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", { status: 401 });
    });

    // Missing key: the backend answers with the fallback payload.
    const missing = new Response(
      JSON.stringify({ fallback: true, reason: "no key" }),
      { status: 200 },
    );
    const missingDecision = classifyRunResponse(
      missing.status,
      await missing.json(),
    );
    expect(missingDecision.fallback).toBe(true);
    const loaded = (await (
      await fetchMock(CANONICAL_RECORDING_URL)
    ).json()) as typeof recording;
    const missingBanner = canonicalBannerText(
      loaded,
      missingDecision.fallback ? missingDecision.reason : "no key",
    );
    expect(missingBanner).toContain("not a live call");
    expect(missingBanner).toContain("recorded 2026-12-15");
    expect(missingBanner).toContain("provider-reported model glm-5p3");
    expect(missingBanner).toContain("no key");

    // Rejected key: the provider answers 401.
    const rejected = await fetchMock("https://example.invalid/api/run");
    const rejectedDecision = classifyRunResponse(rejected.status, null);
    expect(rejectedDecision).toEqual({
      fallback: true,
      reason: "key rejected",
    });
    const rejectedBanner = canonicalBannerText(
      loaded,
      rejectedDecision.fallback ? rejectedDecision.reason : "no key",
    );
    expect(rejectedBanner).toContain("not a live call");
    expect(rejectedBanner).toContain("provider-reported model glm-5p3");
    expect(rejectedBanner).toContain("key rejected");
  });
});
