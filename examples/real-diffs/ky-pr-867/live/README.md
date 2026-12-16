# Real diff: pull request 867 in sindresorhus/ky — LIVE run

Licence: MIT. Credit and thanks to the ky contributors; the diff is
`../pr-867.diff`, kept unmodified.

This folder holds a **LIVE** TestGap run — a real model call, not a mocked
responder.

- Source link: https://github.com/sindresorhus/ky/pull/867
- Merged commit: `06375efbacfc1bdc96f7a4de7560684b765e1274`
- Date: 2026-12-16 (run-log time `2026-12-16T15:46:01.868Z`), with the
  type-error repair pass
- Provider-reported model: `glm-5p3` (as `run-log.jsonl` records it)
- Tokens: `20736` (as `run-log.jsonl` records them)

## Run result (LIVE)

- changed functions mapped: 1 (`source/utils/merge.ts#deepMerge`)
- tests generated: 1 (`deepMerge.testgap.test.ts`), passing on head: 23
- repair pass: 1 repair attempt, 1 repaired
- mutation check: 1 mutant evaluated (`flip true to false` at
  `source/utils/merge.ts:324`), killed
- verified: 1, dropped: 0, truncated: 0

## Files

- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report
- `run-log.jsonl` — the one-line run log
- `deepMerge.testgap.test.ts` — the generated test file

Copied unchanged in content from the live run's output directory; the outputs
contained no absolute paths or host names, so nothing needed rewriting.

The mocked run on the same input is kept separately under the parent folder
and is labelled mocked.

## Reproduce

From the TestGap repository root, with the head tree of the merged commit
checked out somewhere (for example a clone of the repository at that commit):

```sh
npm run build
export FIREWORKS_API_KEY   # from your own environment; never stored in a file
node dist/cli.js run \
  --diff examples/real-diffs/ky-pr-867/pr-867.diff \
  --root /path/to/ky-at-06375ef \
  --model auto
```

The key is read only from the environment. On a host with a working bubblewrap
sandbox no extra setting is needed; a host without one refuses to execute the
untrusted tests rather than weakening isolation.
