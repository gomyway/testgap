# Real diff: pull request 880 in sindresorhus/ky — LIVE run (failed)

Licence: MIT. Credit and thanks to the ky contributors.

- Source link: https://github.com/sindresorhus/ky/pull/880
- Title: Fix `signal` replacement when extending instances
- Base: `294fe63be57d73bda18194b7e23ab7225c054643`
- Head (squash merge commit): `0bda554d448c1b57c17a5c18114432c02465d467`; the
  base is its single parent
- Changed TypeScript source lines: 21
- Ran from TestGap commit: `2ac07765210640de65647cbd050c24e5f7327b0b`
  (`--model auto`, built-in sandbox)
- Date: 2026-12-16 (run-log time `2026-12-16T16:57:00.957Z`)
- Provider-reported model: none — no model call was made (`model: null`,
  `tokens: 0`, exactly as `run-log.jsonl` prints them)

## Run result (LIVE — failed)

No changed function was mapped (`functionsMapped: 0`), so no generation call
was made. The pull request's only changed function body is the unexported
generic arrow `const deepMergeInternal` in `source/utils/merge.ts`, which the
changed-function extraction does not count; `testgap functions` on the same
diff prints `[]`. The result is a recorded, empty analysis rather than a
model failure.

Run log line for the recorded run above (in `run-log.jsonl`):

```json
{"time":"2026-12-16T16:57:00.957Z","model":null,"tokens":0,"promptTokens":0,"completionTokens":0,"reasoningTokens":0,"functionsMapped":0,"testsGenerated":0,"passingOnHead":0,"mutationScore":null,"droppedTests":0,"truncated":0,"tests":[],"repairAttempts":0,"repaired":0}
```
