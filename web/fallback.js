// Recorded-run fallback for the demo page.
//
// When a live call cannot run because the model key is missing or empty, or
// because the provider rejects it (HTTP 401 or 403, or an auth error), the
// page plays the saved canonical run (the LIVE ky PR 867 recording) and says
// so in a clear banner. It never presents the recording as live.

export const CANONICAL_RECORDING_URL = "./recordings/pr-867.json";

/** Demo pull request played when no mode or recording is chosen. */
export const DEFAULT_REPLAY_PR = 867;

/**
 * How a recording describes its model.
 *
 * The provider wording appears only for a live recording whose run log records
 * a real provider response. Mocked runs say plainly that they are mocked and
 * that no model call was made.
 */
export function recordingModelLabel(recording) {
  const runLog = recording.runLog || {};
  const providerReported =
    recording.source === "live" &&
    typeof runLog.model === "string" &&
    runLog.model.length > 0;
  if (providerReported) {
    return {
      kind: "provider",
      text: `Model reported by the provider: ${runLog.model}`,
    };
  }
  if (recording.source === "mocked") {
    const configured = recording.model || runLog.model;
    return {
      kind: "mocked",
      text:
        configured !== undefined && configured !== null && configured !== ""
          ? `Mocked run — no model call was made (configured model ${configured}, not called)`
          : "Mocked run — no model call was made",
    };
  }
  const configured = recording.model || runLog.model;
  return {
    kind: "configured",
    text: `Model configured (not called): ${configured || "none"}`,
  };
}

/** Why the canonical recording is playing, or null when the live path is fine. */
export function fallbackReason({ keyPresent, status, providerAuthError }) {
  if (keyPresent === false) {
    return "no key";
  }
  if (status === 401 || status === 403 || providerAuthError === true) {
    return "key rejected";
  }
  return null;
}

/** Interprets the run API response: fallback with a reason, or continue live. */
export function classifyRunResponse(status, payload) {
  const reason = fallbackReason({
    keyPresent: true,
    status,
    providerAuthError: false,
  });
  if (reason !== null) {
    return { fallback: true, reason };
  }
  if (payload && payload.fallback === true) {
    return {
      fallback: true,
      reason: typeof payload.reason === "string" ? payload.reason : "no key",
    };
  }
  return { fallback: false };
}

/** Banner text for the canonical recorded run. */
export function canonicalBannerText(recording, reason) {
  const runLog = recording.runLog || {};
  const when =
    typeof recording.recordedAt === "string"
      ? recording.recordedAt.replace("T", " ").replace("Z", " UTC")
      : "unknown time";
  const model = runLog.model || recording.model || "unknown";
  return `not a live call — recorded ${when} — provider-reported model ${model} — ${reason}`;
}
