# Real diff: pull request 220 in sindresorhus/p-queue — LIVE run (failed)

Licence: MIT. Credit and thanks to the p-queue contributors.

- Source link: https://github.com/sindresorhus/p-queue/pull/220
- Title: Don't count aborted jobs in `intervalCount`
- Base: `9dff653cad2823764443bfbc410c24445bc95947`
- Head (squash merge commit): `199614ea3ad7eff1e8da28f0b0eb08a44ae57982`; the
  base is its single parent
- Changed TypeScript source lines: 2
- Ran from TestGap commit: `2ac07765210640de65647cbd050c24e5f7327b0b`
  (`--model auto`, built-in sandbox)
- Date: 2026-12-16 (run-log time `2026-12-16T16:58:00.693Z`)
- Provider-reported model: `glm-5p3` (exactly as `run-log.jsonl` prints it)
- Tokens: `13880` (as `run-log.jsonl` records them)

## Run result (LIVE — failed)

One test file was written for `source/index.ts#PQueue.add` and failed the
TypeScript check; the one repair attempt (recorded as
`repair_attempts: 1`, `repaired: false`) did not repair it, so
`testsGenerated` is 0 and nothing was kept. The compiler errors are in
p-queue's own `source/index.ts` and `source/priority-queue.ts` under
`exactOptionalPropertyTypes` (TS2412, TS2322, TS2379), not in the generated
test, so a test-only repair cannot fix them — the analysed project's own
source does not type-check under the strict options the checker applies.

Run log line for the recorded run above (in `run-log.jsonl`):

```json
{"time":"2026-12-16T16:58:00.693Z","model":"glm-5p3","tokens":13880,"promptTokens":11284,"completionTokens":2596,"reasoningTokens":412,"functionsMapped":1,"testsGenerated":0,"passingOnHead":0,"mutationScore":null,"droppedTests":0,"truncated":0,"tests":[{"id":"source/index.ts#PQueue.add","repair_attempts":1,"repaired":false}],"repairAttempts":1,"repaired":0}
```
