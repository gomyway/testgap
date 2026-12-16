# Real diff: pull request 207 in sindresorhus/is — LIVE run

Licence: MIT. Credit and thanks to the sindresorhus/is contributors; the diff
is `../pr-207.diff`, kept unmodified.

This folder holds a **LIVE** TestGap run — a real model call, not a mocked
responder.

- Source link: https://github.com/sindresorhus/is/pull/207
- Merged commit: `25a376875d3c10e3963e2e948960162a221fe583`
- Date: 2026-12-16 (run-log time `2026-12-16T09:23:14.030Z`)
- Provider-reported model: `deepseek-v4p1-flash-1214-ultrafast`
- Tokens: `50390` (as `run-log.jsonl` records them)

## Run result (LIVE)

- changed functions mapped: 3
- tests generated: 3, passing on head: 17, verified by mutation: 2, dropped: 1
- mutation score: 1, truncated: 0

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report
- `run-log.jsonl` — the one-line run log
- the generated `.testgap.test.ts` files

Copied unchanged in content from the live run's output directory; no real host
name, internal path, account id or key-like line was present.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/is-pr-207/pr-207.diff \
  --root /path/to/is-at-25a3768 \
  --model auto
```
