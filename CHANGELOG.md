# Changelog

## Unreleased

- Cut-off model answers (`finish_reason: length`) are retried once at a
  raised token budget close to the 32768 cap with low reasoning effort, and
  the retry logs both budgets.
- The run log records the provider-reported model and token counts
  (prompt, reasoning and completion tokens) for every run, including cut-off
  answers and failed attempts.
