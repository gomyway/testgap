# Real diff: pull request 210 in sindresorhus/is — LIVE run

Licence: MIT. Credit and thanks to the sindresorhus/is contributors.

- Source link: https://github.com/sindresorhus/is/pull/210
- Title: Fix passing in assertion message to `assertArray`
- Base: `ab85d9bca9564eb0f867ab45e3cbf45659d9ac4c`
- Head (squash merge commit): `5565c5e3baed0f63bccf358933b5f54bf3b9cfc8`
- Date: 2026-12-16 (run-log time `2026-12-16T19:22:20.167Z`)
- Provider-reported model: `deepseek-v4p1-flash-1214-ultrafast` (exactly as
  `run-log.jsonl` prints it)
- Tokens: `19717` (as `run-log.jsonl` records them)

## Run result (LIVE)

- changed functions mapped: 1 (`source/index.ts#assertArray`)
- tests generated: 1 (`assertArray.testgap.test.ts`), passing on head: 7
- mutation score: 1 (kept test caught its mutants)
- verified: 1, dropped: 0, repair attempts: 0

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report, with the recorded run details
- `run-log.jsonl` — the one-line run log
- `assertArray.testgap.test.ts` — the generated test file

Copied unchanged in content from the live run's output directory; no real
host name, internal path, account id or key-like line was present.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/is-pr-210/pr-210.diff \
  --root /path/to/is-at-5565c5e \
  --model auto
```
