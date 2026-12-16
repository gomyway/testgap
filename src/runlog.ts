/**
 * One-line log of the model work in a run.
 *
 * Every run produces one JSON line naming the model the responses reported (or
 * `mocked` when no response did), the prompt, completion, reasoning and total
 * tokens they used — including cut-off answers and failed attempts — how many functions the
 * diff mapped, how many tests were generated, how many passed on the head
 * tree, the mutation score and how many tests were dropped.
 */

/** One mutant and whether a kept test caught it. */
interface VerdictLike {
  readonly state: string;
}

/** What a run produces, structurally (kept free of module cycles). */
export interface RunLogSource {
  /** Models the provider reported in its responses, in first-seen order. */
  readonly models: readonly string[];
  readonly usage: {
    readonly promptTokens: number;
    readonly completionTokens: number;
    readonly reasoningTokens: number;
    readonly totalTokens: number;
  };
  readonly summary: {
    readonly generated: number;
    readonly passOnHead: number;
    readonly dropped: number;
    readonly mocked: boolean;
  };
  readonly mutantVerdicts: readonly VerdictLike[];
  /** Functions whose generation failed because the output was truncated. */
  readonly truncated: number;
}

/** The per-run record. */
export interface RunLogEntry {
  readonly time: string;
  readonly model: string | null;
  readonly tokens: number;
  /** Prompt tokens the provider reported, including cut-off and failed calls. */
  readonly promptTokens: number;
  /**
   * Completion tokens the provider reported, including cut-off and failed
   * calls.
   */
  readonly completionTokens: number;
  /**
   * Reasoning tokens the provider reported, kept separate from the completion
   * tokens, including cut-off and failed calls.
   */
  readonly reasoningTokens: number;
  readonly functionsMapped: number;
  readonly testsGenerated: number;
  readonly passingOnHead: number;
  /** Killed mutants over evaluated mutants; null when nothing was mutated. */
  readonly mutationScore: number | null;
  readonly droppedTests: number;
  readonly truncated: number;
}

/** Killed mutants over all evaluated mutants, or null when none ran. */
export function mutationScore(
  verdicts: readonly VerdictLike[],
): number | null {
  if (verdicts.length === 0) {
    return null;
  }
  const killed = verdicts.filter((verdict) => verdict.state === "KILLED").length;
  return Math.round((killed / verdicts.length) * 1000) / 1000;
}

/** Builds the entry for one run. */
export function buildRunLogEntry(
  source: RunLogSource,
  functionsMapped: number,
): RunLogEntry {
  // The provider-reported id stands even when no test survived; "mocked" only
  // when a mocked run produced no response at all.
  const model =
    source.models[0] ?? (source.summary.mocked ? "mocked" : null);
  return {
    time: new Date().toISOString(),
    model,
    tokens: source.usage.totalTokens,
    promptTokens: source.usage.promptTokens,
    completionTokens: source.usage.completionTokens,
    reasoningTokens: source.usage.reasoningTokens,
    functionsMapped,
    testsGenerated: source.summary.generated,
    passingOnHead: source.summary.passOnHead,
    mutationScore: mutationScore(source.mutantVerdicts),
    droppedTests: source.summary.dropped,
    truncated: source.truncated,
  };
}

/** The single JSON line for a log file or output stream. */
export function runLogLine(entry: RunLogEntry): string {
  return JSON.stringify(entry);
}
