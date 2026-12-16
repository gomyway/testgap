# Real diff: pull request 880 in sindresorhus/ky — LIVE run

Licence: MIT. Credit and thanks to the ky contributors.

- Source link: https://github.com/sindresorhus/ky/pull/880
- Title: Fix `signal` replacement when extending instances
- Base: `294fe63be57d73bda18194b7e23ab7225c054643`
- Head (squash merge commit): `0bda554d448c1b57c17a5c18114432c02465d467`
- Date: 2026-12-16 (run-log time `2026-12-16T19:30:27.954Z`)
- Provider-reported model: `glm-5p3` (exactly as `run-log.jsonl` prints it)
- Tokens: `19340` (as `run-log.jsonl` records them)

## Run result (LIVE — passed on rerun)

- changed functions mapped: 1 (`source/utils/merge.ts#deepMergeInternal`)
- tests generated: 1 (`deepMergeInternal.testgap.test.ts`), passing on head:
  31
- repair pass: 1 repair attempt, 1 repaired
- mutation score: 1 (kept test caught its mutants)
- verified: 1, dropped: 0

The kept record here is the passing rerun; the earlier attempt failed with an
empty answer and its output is not kept.

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report, with the recorded run details
- `run-log.jsonl` — the one-line run log
- `deepMergeInternal.testgap.test.ts` — the generated test file

Copied unchanged in content from the live run's output directory; no real
host name, internal path, account id or key-like line was present.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere:

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/ky-pr-880/pr-880.diff \
  --root /path/to/ky-at-0bda554 \
  --model auto
```
