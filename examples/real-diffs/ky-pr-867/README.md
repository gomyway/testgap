# Real diff: pull request 867 in sindresorhus/ky

Licence: MIT. Credit and thanks to the ky contributors; the diff file here is
their change, kept unmodified for reproducibility.

- Source link: https://github.com/sindresorhus/ky/pull/867
- Merged commit: `06375efbacfc1bdc96f7a4de7560684b765e1274`
- Change: the exported arrow function `deepMerge` in `source/utils/merge.ts`
  now expands a numeric `retry` shorthand at the root options level before
  merging.

## Run result (mocked)

This run used the offline scripted responder (`scripts/mock-responder.mjs`),
not a model call; every output is labelled mocked.

- changed functions mapped: 1 (`source/utils/merge.ts#deepMerge`)
- untested analysis: 1 untested
- tests generated: 1, type-checked against the project's own tsconfig
- passing on head: 1
- mutation check: 1 mutant evaluated (`flip true to false`), survived
- verified: 0, dropped: 1
- failed stages: none

The captured CLI output is in `cli-output.txt` and the run-log line is in
`run-log.jsonl`.

A **LIVE** run of the same input (real model call, labelled LIVE) is kept
separately in [`live/`](live/README.md).

## Reproduce

From the repository root, with the head tree of the merged commit checked out
somewhere (for example `git clone` of the repository at that commit):

```sh
npm run build
node dist/cli.js run \
  --diff examples/real-diffs/ky-pr-867/pr-867.diff \
  --root /path/to/ky-at-06375ef \
  --mock scripts/mock-responder.mjs
```

On a host with a working bubblewrap sandbox no extra setting is needed. On a
host without one (for example a container that forbids new namespaces), add
`TESTGAP_ALLOW_UNSANDBOXED_TESTS=1` in front of the command for this trusted
public input; normal runs stay fail-closed.

To use a real model instead of the offline responder, drop `--mock` and
`export FIREWORKS_API_KEY` in your shell first.
