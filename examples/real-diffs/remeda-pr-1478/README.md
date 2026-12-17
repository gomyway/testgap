# Real diff: pull request 1478 in remeda/remeda — LIVE run

Licence: MIT. Credit and thanks to the remeda contributors.

- Source link: https://github.com/remeda/remeda/pull/1478
- Title: fix(dropFirstBy, dropLast, dropWhile, takeWhile): support lazy evaluation
- Base: `362dd05d3bfbe73f40a49cf4891178f9ca846dfd`
- Head (squash merge commit): `4d8c7e921954891a27f37b257038bcb74c26add9`
- Date: 2026-12-17 (run-log time `2026-12-17T05:52:59.615Z`)
- Provider-reported models (as `run-log.jsonl` prints them): `glm-5p3`, `deepseek-v4p1-flash-1214-ultrafast`
- Tokens: `18832` (as `run-log.jsonl` records them)

## Run result (LIVE)

- functions mapped: 6; skipped: 4 (tested)
- tests generated: 2 (`dropLastImplementation.testgap.test.ts` and
  `orderRuleComparer.testgap.test.ts`), passing on head: 18
- repair passes: 1; repaired: 1
- mutation check: kept tests caught 3 of 3 and 6 of 6 mutants
- verified: 2, dropped: 0, retry_count: 1

## Files

- `SOURCE` — upstream repository, pull request and commit details
- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report, with the recorded run details
- `run-log.jsonl` — the run log line
- `dropLastImplementation.testgap.test.ts` and
  `orderRuleComparer.testgap.test.ts` — the generated test files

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
  --root /path/to/remeda-at-4d8c7e9/packages/remeda \
  --model auto
```
