import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const recordingsDirectory = fileURLToPath(
  new URL("../web/recordings", import.meta.url),
);

interface Recording {
  readonly format: string;
  readonly recordedAt: string;
  readonly source: string;
  readonly pr: number;
  readonly summary: string;
  readonly verifiedTests: readonly {
    readonly functionId: string;
    readonly code: string;
    readonly caught: readonly { readonly id: string }[];
    readonly mutantsTotal: number;
  }[];
  readonly droppedTests: readonly { readonly reason: string }[];
  readonly headResults: readonly { readonly name: string }[];
  readonly mutantVerdicts: readonly { readonly state: string }[];
}

function load(pr: number): Recording {
  return JSON.parse(
    readFileSync(join(recordingsDirectory, `pr-${pr}.json`), "utf8"),
  ) as Recording;
}

describe("shipped recordings", () => {
  it("labels every initial recording as mocked with a timestamp", () => {
    for (const pr of [1, 2, 3]) {
      const recording = load(pr);
      expect(recording.format).toBe("testgap-recording");
      expect(recording.pr).toBe(pr);
      expect(recording.source).toBe("mocked");
      expect(Number.isNaN(Date.parse(recording.recordedAt))).toBe(false);
      expect(recording.summary.length).toBeGreaterThan(0);
    }
  });

  it("replays demo PR 2 with verified tests and mutation verdicts", () => {
    const recording = load(2);

    expect(recording.summary).toContain("2 verified");
    expect(recording.summary).toContain("(mocked)");
    expect(recording.verifiedTests).toHaveLength(2);
    expect(recording.mutantVerdicts).toHaveLength(12);
    for (const test of recording.verifiedTests) {
      expect(test.caught.length).toBeGreaterThan(0);
      expect(test.code).toContain("from \"../src/");
    }
  });

  it("replays demo PR 3 with a dropped test", () => {
    const recording = load(3);

    expect(recording.summary).toContain("1 dropped");
    expect(recording.droppedTests).toHaveLength(1);
    expect(recording.droppedTests[0]?.reason).toContain("passed all");
  });

  it("replays demo PR 1 as nothing to add", () => {
    const recording = load(1);

    expect(recording.summary).toContain("0 generated");
    expect(recording.verifiedTests).toHaveLength(0);
  });

  it("replays the live ky PR 867 run labelled live with its provider model", () => {
    const recording = JSON.parse(
      readFileSync(join(recordingsDirectory, "pr-867.json"), "utf8"),
    ) as Recording & {
      readonly model: string;
      readonly runLog: { readonly model: string; readonly tokens: number };
      readonly mutantVerdicts: readonly { readonly state: string }[];
    };

    expect(recording.source).toBe("live");
    expect(recording.model).toBe("glm-5p3");
    expect(recording.runLog.model).toBe("glm-5p3");
    expect(recording.runLog.tokens).toBe(19245);
    expect(recording.summary).toContain("1 verified");
    expect(recording.verifiedTests).toHaveLength(1);
    expect(recording.mutantVerdicts[0]?.state).toBe("KILLED");
  });
});
