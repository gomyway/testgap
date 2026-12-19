# Adopting TestGap in a repository

This guide is for a team adding TestGap to a TypeScript repository that
reviews pull requests. It takes one workflow file and one repository secret;
no code change to the repository is required.

## Why a startup team adopts TestGap

TestGap keeps untested pull-request changes from merging. It maps the
TypeScript functions a pull request touches, generates Vitest regression
tests for the changed functions that lack them, and keeps only tests that
pass on the pull request head and fail on a mutated copy. A startup team
gets regression tests for the functions a PR touches without hand-writing
them, fewer untested changes merged, and less reviewer time spent chasing
tests.

## Market readiness and install

TestGap runs inside the pull-request workflow a startup already has: add the
workflow file below and the action runs on every pull request, checks out
the base and head commits, and comments a sticky report on the pull request.
No change to the repository's source or test setup is required, and a team
can install the GitHub Action today. The exact action lines below already
work in this repository (the same reference and inputs as
[`examples/testgap.yml`](../examples/testgap.yml)).

## 1. Add the workflow

Create `.github/workflows/testgap.yml` in your repository:

```yaml
name: TestGap

on:
  pull_request:

permissions:
  contents: read
  pull-requests: write

jobs:
  testgap:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      # Use the trusted published action, never a copy from the pull request.
      - uses: gomyway/testgap@public-main
        with:
          fireworks-api-key: ${{ secrets.FIREWORKS_API_KEY }}
          model: auto
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

The workflow checks out the pull request without persisting credentials and
runs the action on the pull request's base and head commits. `model: auto`
lets the Nexus Auto route pick an open-weight model for each call; the
provider reports which model answered, and the run log and the pull request
comment record that reported id. To pin a specific open-weight model instead,
replace `auto` with its model id.

## 2. Add the secret

In the repository's settings, under Secrets and variables → Actions, add a
repository secret named `FIREWORKS_API_KEY` holding your own Fireworks API
key. The workflow above references it only as a secret placeholder; never put
a key value in the workflow file. The action passes the key only to its own
model client — it is not written into the report, the comment or the run log.

## 3. What the pull request comment shows

Each run creates or updates **one sticky comment** on the pull request (the
same comment is edited on later runs), rendered from the Markdown report:

- **Summary line** — how many tests were generated, passed on the head tree,
  were verified by mutation, and were dropped.
- **Kept tests** — one collapsible block per verified test, with the function
  it covers, the test file path, the mutants it caught (each with its source
  `file:line`) and the generated test's source.
- **Dropped tests** — tests that were not kept and the reason (failed
  baseline, vacuous, or unmutable).
- **Run details** — `Model reported by the provider` (the model id the
  responses named), token usage, the estimated cost line (or "not
  estimated" when the price table has no entry for the reported model), the
  duration and the version.

The action also writes the same report and the one-line run log into the
GitHub job summary. The report format is documented in
[`docs/run-log.md`](run-log.md) for the run-log line.

## 4. Running without a key (mock mode)

Mock mode makes no inference call and needs no key; every output is labelled
`(mocked)`.

- **Locally, the built-in demo:** from a fresh checkout of this repository,
  install the dependencies first and then run the demo:

  ```sh
  npm ci
  npm run demo
  ```

  `npm ci` installs the development dependencies the build needs (`tsup`
  among them). `npm run demo` runs the build itself (its `predemo` step),
  builds a throwaway two-commit repository from the checked-in demo library
  and runs the whole pipeline with canned model responses; the summary line
  ends in `(mocked)`. No key is needed and no inference call is made.
- **Locally, your own diff:** from a fresh checkout, after `npm ci` and
  `npm run build`, run
  `node dist/cli.js run --diff <saved.diff> --root <repo-dir> --mock <responses.json>`,
  where the mock file holds canned chat-completion responses.
- **In the Action:** pass the `mock-responses` input with a path to canned
  chat-completion JSON and leave the real key out — the action documents
  that input as "Testing only. Canned chat-completion JSON used instead of
  the network." (see [`action.yml`](../action.yml)).

## 5. Cost and speed, traced to recorded runs

Only the figures below are given, and each is copied from the committed file
named beside it. Nothing here is a projection; runs with different diffs,
models or provider conditions will differ.

| Recorded run | Provider-reported model | Tokens | Wall time | Outcome | Source files |
| --- | --- | --- | --- | --- | --- |
| sindresorhus/is #207, live | `deepseek-v4p1-flash-1214-ultrafast` | 50390 | 28902 ms | 3 functions mapped, 3 tests generated, 17 passing on head, mutation score 1, 1 dropped | [`run-log.jsonl`](../examples/real-diffs/is-pr-207/live/run-log.jsonl), [`report.md`](../examples/real-diffs/is-pr-207/live/report.md) |
| sindresorhus/is #217, live | `deepseek-v4p1-flash-1214-ultrafast` | 19164 | 49316 ms | 1 function mapped, 1 test generated, 16 passing on head, mutation score 1, 0 dropped | [`run-log.jsonl`](../examples/real-diffs/is-pr-217/live/run-log.jsonl), [`report.md`](../examples/real-diffs/is-pr-217/live/report.md) |
| sindresorhus/ky #867, live | `glm-5p3` | 20736 | 62591 ms | 1 function mapped, 1 test generated, 23 passing on head, mutation score 1, 0 dropped | [`run-log.jsonl`](../examples/real-diffs/ky-pr-867/live/run-log.jsonl), [`report.md`](../examples/real-diffs/ky-pr-867/live/report.md) |
| sindresorhus/ky #877, live | `glm-5p3` | 14908 | 89639 ms | 1 function mapped, 0 tests generated (recorded result) | [`run-log.jsonl`](../examples/real-diffs/ky-pr-877/live/run-log.jsonl), [`report.md`](../examples/real-diffs/ky-pr-877/live/report.md) |
| Demo pull request 2, live workflow run | `glm-5p3` | 1651 | 21659 ms | 2 functions mapped, 2 tests generated, 14 passing on head, mutation score 1, 0 dropped | [`run-49756795828.log`](../examples/live-pr-runs/pr-2/run-49756795828.log) (run-log line 265, duration line 267) |
| Demo pull request 3, live workflow run | `deepseek-v4p1-flash-1214-ultrafast` | 1230 | 16220 ms | 1 function mapped, 1 test generated, 6 passing on head, mutation score 1, 0 dropped | [`run-49756915686.log`](../examples/live-pr-runs/pr-3/run-49756915686.log) (run-log line 265, duration line 267) |

Notes that also trace to those files:

- **Cost:** the live reports record the cost line as
  `estimated cost: not estimated` for the provider-reported models above (for
  example [`examples/real-diffs/ky-pr-867/live/report.md`](../examples/real-diffs/ky-pr-867/live/report.md));
  no dollar figure is recorded in these files, so none is given here.
- **Mock runs** record 0 tokens because they make no model call, for example
  [`examples/real-diffs/ky-pr-867/run-log.jsonl`](../examples/real-diffs/ky-pr-867/run-log.jsonl).

## 6. Where to read more

- [`docs/business-value.md`](business-value.md) — who adopts TestGap and the
  figures traced to the recorded runs.
- [`docs/run-log.md`](run-log.md) — the run-log line fields.
- [`docs/runtime-model.md`](runtime-model.md) — what `auto` reported in live
  runs.
