# Real diff: pull request 220 in sindresorhus/p-queue — LIVE run

Licence: MIT. Credit and thanks to the p-queue contributors.

- Source link: https://github.com/sindresorhus/p-queue/pull/220
- Title: Don't count aborted jobs in `intervalCount`
- Base: `9dff653cad2823764443bfbc410c24445bc95947`
- Head (squash merge commit): `199614ea3ad7eff1e8da28f0b0eb08a44ae57982`
- Date: 2026-12-16 (run-log time `2026-12-16T19:21:46.954Z`)
- Provider-reported model: `glm-5p3` (exactly as `run-log.jsonl` prints it)
- Tokens: `5519` (as `run-log.jsonl` records them)

## Run result (LIVE)

- changed functions mapped: 1 (`source/index.ts#PQueue.add`)
- tests generated: 1 (`add.testgap.test.ts`), passing on head: 13
- mutation score: 1 (kept test caught its mutants)
- verified: 1, dropped: 0, repair attempts: 0

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report, with the recorded run details
- `run-log.jsonl` — the one-line run log
- `add.testgap.test.ts` — the generated test file

Copied unchanged in content from the live run's output directory; no real
host name, internal path, account id or key-like line was present.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/p-queue-pr-220/pr-220.diff \
  --root /path/to/p-queue-at-199614e \
  --model auto
```
