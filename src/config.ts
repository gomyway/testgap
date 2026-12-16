/**
 * Runtime configuration.
 *
 * The model id is the single default for the whole tool. `TESTGAP_MODEL`
 * overrides it; nothing here reads or stores credentials.
 */

/** Open-weight model id served by Fireworks. */
export const DEFAULT_MODEL = "accounts/fireworks/models/llama-v3p1-8b-instruct";

/** Resolves the model id for this run. */
export function modelId(): string {
  const configured = process.env["TESTGAP_MODEL"];
  return configured !== undefined && configured.length > 0
    ? configured
    : DEFAULT_MODEL;
}

/** The explicitly configured model id, or null when none was given. */
export function explicitModel(): string | null {
  const configured = process.env["TESTGAP_MODEL"];
  return configured !== undefined && configured.length > 0 ? configured : null;
}

/**
 * Default output budget for one generation call.
 *
 * Routed models can spend part of the budget on reasoning tokens, so the
 * budget is generous enough for the test file itself plus that overhead.
 */
export const DEFAULT_MAX_TOKENS = 4096;

/** Resolves the generation token budget for this run. */
export function maxTokens(): number {
  const configured = Number(process.env["TESTGAP_MAX_TOKENS"]);
  return Number.isInteger(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_TOKENS;
}
