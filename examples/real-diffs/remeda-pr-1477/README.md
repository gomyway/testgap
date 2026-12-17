# Real diff: pull request 1477 in remeda/remeda — LIVE run

Licence: MIT. Credit and thanks to the remeda contributors.

- Source link: https://github.com/remeda/remeda/pull/1477
- Title: fix(countBy, difference, dropFirstBy, rankBy, sortedX, takeFirstBy): minor edge-case fixes
- Base: `9f017be6af61e055f8735bd7b9416a54d821b061`
- Head (squash merge commit): `362dd05d3bfbe73f40a49cf4891178f9ca846dfd`
- Date: 2026-12-17 (run-log time `2026-12-17T05:51:10.448Z`)
- Provider-reported model (as `run-log.jsonl` prints it): `deepseek-v4p1-flash-1214-ultrafast`
- Tokens: `8689` (as `run-log.jsonl` records them)

## Run result (LIVE)

- functions mapped: 2; skipped: 1 (`src/internal/heap.ts#heapMaybeInsert`, tested)
- tests generated: 1 (`countByImplementation.testgap.test.ts`), passing on head: 9
- mutation check: kept test caught 5 of 5 mutants
- verified: 1, dropped: 0, retry_count: 1

## Files

- `SOURCE` — upstream repository, pull request and commit details
- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report, with the recorded run details
- `run-log.jsonl` — the run log line
- `countByImplementation.testgap.test.ts` — the generated test file

Copied unchanged in content from the live run's output directory; no real
host name, internal path, account id or key-like line was present.

## Reproduce

From the TestGap repository root, with the head tree checked out and the
package root `packages/remeda` used as the analysed root:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff <diff file for this pull request> \
  --root /path/to/remeda-at-362dd05/packages/remeda \
  --model auto
```
