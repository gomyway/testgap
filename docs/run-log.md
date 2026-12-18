# Run log

Every TestGap run produces one JSON line summarising the model work and the
outcome:

```json
{"time":"2026-12-15T04:30:00Z","model":"accounts/fireworks/models/llama-v3p1-8b-instruct","tokens":988,"promptTokens":612,"completionTokens":376,"reasoningTokens":96,"functionsMapped":2,"testsGenerated":2,"passingOnHead":4,"mutationScore":0.667,"droppedTests":0}
```

Fields:

- `time` — when the run finished (ISO 8601).
- `model` — the model the provider reported in its responses; `mocked` when
  a mocked run produced no response; `null` when nothing ran. A provider-
  reported model is kept even when no test survived or an attempt failed.
- `tokens` — total tokens the responses reported, including repair attempts.
- `promptTokens`, `completionTokens` — the prompt and completion token counts
  the provider reported, including cut-off answers and failed attempts.
- `reasoningTokens` — the reasoning tokens the provider broke out of the
  completion tokens, recorded separately from them, including cut-off answers
  and failed attempts.
- `functionsMapped` — changed functions the diff mapped.
- `testsGenerated` — test files written and type-checked.
- `passingOnHead` — tests that passed on the unchanged head.
- `mutationScore` — killed mutants over evaluated mutants, or `null` when the
  mutation stage did not run.
- `droppedTests` — tests that were not kept (failed baseline, vacuous, or
  unmutable).
- `tests` — per-test repair records: `id` (the function id), `repair_attempts`
  (0 or 1: whether the type-error repair pass ran for that test) and
  `repaired` (true when the repaired test passed the TypeScript check).
- `repairAttempts`, `repaired` — totals of the two per-test repair fields,
  also shown in the run summary and the report.
- `retry_count` — retries inside generation calls; all attempts count as a
  single generation.
- `length_stops` — provider attempts that stopped at the token budget
  (`finish_reason: length`), including attempts that were retried.
- `empty_answers` — provider attempts that returned no answer text.
- `budget_skips` — functions skipped because their per-function time budget
  was spent.
- `baseline_failures` — tests that failed on the unchanged head, each with
  the first lines of its baseline Vitest output; the incremental stream also
  appends a `baseline` event with the same output.
- `attempts` — every provider attempt made by generation calls, in order,
  with the reported `model`, `finish_reason`, `empty` flag and `tokens`.

Where it appears:

- the CLI's line output prints the line after the summary;
- the JSON report carries the same object as `runLog`;
- the Action logs the line and appends it to the job summary;
- the demo page's recorded mode shows the bundled recordings' log line;
- setting `TESTGAP_RUN_LOG` to a path appends the line to that file.
