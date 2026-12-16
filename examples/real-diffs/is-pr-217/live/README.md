# Real diff: pull request 217 in sindresorhus/is — LIVE run

Licence: MIT. Credit and thanks to the sindresorhus/is contributors; the diff
is `../pr-217.diff`, kept unmodified.

This folder holds a **LIVE** TestGap run — a real model call, not a mocked
responder.

- Source link: https://github.com/sindresorhus/is/pull/217
- Merged commit: `e7c84fcb797ea9857fa56750688440bf3f347589`
- Date: 2026-12-16 (run-log time `2026-12-16T15:47:20.587Z`), with the
  type-error repair pass
- Provider-reported model: `deepseek-v4p1-flash-1214-ultrafast`
- Tokens: `19164` (as `run-log.jsonl` records them)

## Run result (LIVE)

- changed functions mapped: 1
- tests generated: 1, passing on head: 16, verified by mutation: 1, dropped: 0
- repair pass: 0 repair attempts
- mutation score: 1, truncated: 0

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report
- `run-log.jsonl` — the one-line run log
- `isClass.testgap.test.ts` — the generated test file

Copied unchanged in content from the live run's output directory; no real host
name, internal path, account id or key-like line was present.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/is-pr-217/pr-217.diff \
  --root /path/to/is-at-e7c84fc \
  --model auto
```
