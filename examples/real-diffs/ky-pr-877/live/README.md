# Real diff: pull request 877 in sindresorhus/ky — LIVE run (failed)

Licence: MIT. Credit and thanks to the ky contributors; the diff is
`../pr-877.diff`, kept unmodified.

This folder holds a **LIVE** TestGap run — a real model call, not a mocked
responder.

- Source link: https://github.com/sindresorhus/ky/pull/877
- Merged commit: `294fe63be57d73bda18194b7e23ab7225c054643`
- Date: 2026-12-16 (run-log time `2026-12-16T09:28:35.035Z`)
- Provider-reported model: `glm-5p3`
- Tokens: `14908` (as `run-log.jsonl` records them)

## Run result (LIVE — failed)

- changed functions mapped: 1 (`source/core/Ky.ts#Ky.create`, a class method)
- tests generated: 0, passing on head: 0, verified by mutation: 0, dropped: 0
- mutation score: not run (`null`), truncated: 0
- the report records the generation failure: the model returned an empty
  answer (HTTP 200, finish_reason: length), and the repair attempt did not
  type-check

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report
- `run-log.jsonl` — the one-line run log
- `create.testgap.test.ts` — the generated test file that failed to type-check

Copied unchanged in content from the live run's output directory; the only
URLs present are the reserved example-domain placeholders inside the generated
test code, with no real host name, internal path, account id or key-like line.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/ky-pr-877/pr-877.diff \
  --root /path/to/ky-at-294fe63 \
  --model auto
```
