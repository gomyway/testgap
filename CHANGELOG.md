# Changelog

## Unreleased

- Cut-off model answers (`finish_reason: length`) are retried once at a
  raised token budget close to the 32768 cap with low reasoning effort, and
  the retry logs both budgets.
- The run log records the provider-reported model and token counts
  (prompt, reasoning and completion tokens) for every run, including cut-off
  answers and failed attempts.
- A generated test that fails the TypeScript check gets exactly one repair
  pass: the compiler errors and the declarations of the types they name
  (resolved through the test's imports into the repository's sources or
  `.d.ts` files, capped to a few KB) go back to the same model, and the
  repaired test is re-checked and run through the existing checks. The run
  log records per-test `repair_attempts` and `repaired`, counted in the run
  summary and the report; mock mode can exercise the pass with a canned
  repair.
