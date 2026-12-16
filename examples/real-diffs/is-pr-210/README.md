# Real diff: pull request 210 in sindresorhus/is — LIVE runs (failed)

Licence: MIT. Credit and thanks to the sindresorhus/is contributors.

- Source link: https://github.com/sindresorhus/is/pull/210
- Title: Fix passing in assertion message to `assertArray`
- Base: `ab85d9bca9564eb0f867ab45e3cbf45659d9ac4c`
- Head (squash merge commit): `5565c5e3baed0f63bccf358933b5f54bf3b9cfc8`; the base
  is its single parent
- Changed TypeScript source lines: 8
- Ran from TestGap commit: `2ac07765210640de65647cbd050c24e5f7327b0b`
  (`--model auto`, built-in sandbox)
- Date: 2026-12-16 (run-log times `2026-12-16T16:58:40.724Z` and
  `2026-12-16T17:05:32.758Z`)
- Provider-reported model: `deepseek-v4p1-flash-1214-ultrafast` (attempt 2,
  exactly as `run-log.jsonl` prints it)

## Run result (LIVE — failed)

Two attempts were made, both recorded in `run-log.jsonl`:

- Attempt 1 (16:58Z) failed: the generation request failed with
  `fetch failed`; the run log records `model: null`, `tokens: 0` and
  0 tests.
- Attempt 2 (17:04Z, the same diff, root and sandbox) ran the real model:
  1 test file was generated for `source/index.ts#assertArray`, type-checked
  with 0 failed checks and no repair attempt, and its 8 cases passed on the
  head tree. The file was then dropped because no mutants could be generated
  for `assertArray`, so 0 tests were kept — a vacuous-test drop, not a
  generation failure.

Run log lines for the recorded runs above (in `run-log.jsonl`):

```json
{"time":"2026-12-16T16:58:40.724Z","model":null,"tokens":0,"promptTokens":0,"completionTokens":0,"reasoningTokens":0,"functionsMapped":1,"testsGenerated":0,"passingOnHead":0,"mutationScore":null,"droppedTests":0,"truncated":0,"tests":[{"id":"source/index.ts#assertArray","repair_attempts":0,"repaired":false}],"repairAttempts":0,"repaired":0}
{"time":"2026-12-16T17:05:32.758Z","model":"deepseek-v4p1-flash-1214-ultrafast","tokens":20758,"promptTokens":15682,"completionTokens":5076,"reasoningTokens":4116,"functionsMapped":1,"testsGenerated":1,"passingOnHead":8,"mutationScore":null,"droppedTests":1,"truncated":0,"tests":[{"id":"source/index.ts#assertArray","repair_attempts":0,"repaired":false}],"repairAttempts":0,"repaired":0}
```
