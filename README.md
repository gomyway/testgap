# TestGap

**Who this is for:** developers and reviewers who merge pull requests and want
to know which changed functions lack tests. TestGap finds the TypeScript
functions a pull request changed but left untested, writes Vitest tests for
them with Fireworks open-weight models, and keeps only the tests that pass on
the pull request head and fail on a mutated copy.

**Live demo:** [https://testgap-3u7.pages.dev](https://testgap-3u7.pages.dev)

## Who it is for

TestGap is for developers and reviewers who merge pull requests and want to know which changed functions lack tests; see [`docs/business-value.md`](docs/business-value.md) for who adopts it and what they save, and [`docs/adopt.md`](docs/adopt.md) for how a team adopts TestGap in a repository.

## Business value

A startup team adopts TestGap to keep untested pull-request changes from
merging. For each pull request, TestGap maps the TypeScript functions the
diff touches, writes Vitest regression tests for the changed functions that
have no test, runs them on the pull request head, and keeps only the tests
that pass on head and fail on a mutated copy of the function. The team gains
regression tests for the functions a PR touches without asking the author
to write them by hand, fewer untested changes merged, and less reviewer time
spent chasing tests. A test that survives mutation is evidence it would
notice broken behaviour, not just that lines ran.

## Market readiness

TestGap fits the pull-request workflow a startup already uses: add the
GitHub Action to the repository and it runs on each pull request, checks out
the base and head commits, and comments a single sticky report with the kept
tests, dropped tests and run details. No change to the repository's source
or test setup is needed. A team can install the GitHub Action today from the
published repository using the exact lines in
[`examples/testgap.yml`](examples/testgap.yml):

```yaml
- uses: gomyway/testgap@public-main
  with:
    fireworks-api-key: ${{ secrets.FIREWORKS_API_KEY }}
    model: auto
    github-token: ${{ secrets.GITHUB_TOKEN }}
```

Add `FIREWORKS_API_KEY` as a repository secret; the workflow file references
it only as a placeholder. The CLI can also be tried without installing
anything with the command in Quickstart below.

## Quickstart

```sh
# try the CLI from GitHub without installing anything
npx --yes github:gomyway/testgap --help
```

```yaml
- uses: gomyway/testgap@public-main
  with:
    fireworks-api-key: ${{ secrets.FIREWORKS_API_KEY }}
    model: auto
    github-token: ${{ secrets.GITHUB_TOKEN }}
```

**The problem:** a pull request changes functions and merges without any test
that would notice if that behaviour broke. Coverage says the lines ran;
nothing says a test would fail if the function were wrong. TestGap closes that
gap: it finds the changed functions a pull request left untested, writes
Vitest tests for them with Fireworks open-weight models, and keeps only the
tests that pass on the pull request head **and** fail on a mutated copy of the
function.

## Quick start

### GitHub Action

The complete workflow lives in [`examples/testgap.yml`](examples/testgap.yml):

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
      # The scheduled release publishes the action on this branch; pin the
      # published commit SHA for production use.
      - uses: gomyway/testgap@public-main
        with:
          fireworks-api-key: ${{ secrets.FIREWORKS_API_KEY }}
          model: auto
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

Copy that file into `.github/workflows/` of the repository you want to
analyse, and add `FIREWORKS_API_KEY` (a Fireworks API key you obtain from the
provider) as a repository secret — the workflow above shows the placeholder
reference only, and no key value belongs in the file. The workflow checks out
the pull request without persisting credentials and runs the trusted
published action, which comments one sticky report on the pull request and
writes the job summary.

The demo repository (`gomyway/testgap-demo`) dispatches this action manually
with a boolean `live` input: `false` (default) keeps its runs mock-backed —
placeholder key, canned responses, comment labelled `(mocked)` — while `true`
runs the real model, passing `secrets.FIREWORKS_API_KEY` only to the action
step (never an environment block), leaving the model on auto and commenting
the provider-reported model id.

### CLI

The package is not on the npm registry. Install it from the GitHub
repository in one command:

```sh
npm install -g "$(npm pack github:gomyway/testgap | tail -1)"
```

`npm pack` fetches the repository over git, runs the package's `prepare` step
(the compiled `dist/` is committed, so the step rebuilds only when it is
missing), and the install resolves all dependencies from the resulting
tarball. Verified: installed this way into a temporary npm prefix,
`testgap --help` prints its usage.

From a clone instead:

```sh
git clone https://github.com/gomyway/testgap.git
cd testgap
npm ci
npm install -g .
```

(The global command links into the clone, so keep the directory around.)

Then, from a checkout of the repository you want to analyse:

```sh
testgap run --model auto --base origin/main --head HEAD --format md
```

Real model runs need a Fireworks API key in the environment: put it in your
shell and `export FIREWORKS_API_KEY` before running. Nothing is read from a
file, and no credential is stored in the repository. `--format md` or
`--format json` renders a report instead of the line output, and `--out`
writes it to a path.

Generation options:

- `--max-tokens <n>` sets the output token budget per generation call; the
  default leaves headroom for reasoning tokens, and `TESTGAP_MAX_TOKENS` sets
  the same value from the environment. Routed models can spend part of the
  budget on reasoning tokens, so the budget is generous.
- When a response reports `finish_reason: length`, including an empty cut-off
  answer, or returns empty text, the client retries once with the budget
  raised to the cap and low reasoning effort; a response still cut off after
  that is reported with the reason `truncated` (distinct from compile and test
  failures), and length stops and empty answers are counted in the run log
  and report.
- `TESTGAP_FUNCTION_BUDGET_MS` caps the wall-clock time spent generating one
  function's test, retries and repair passes included. Once a function's
  budget is spent it is skipped with the reason `budget`, so a slow reasoning
  model cannot hold up the run; budget skips are counted in the run log and
  report.
- `--model <id>` overrides the model for one run (see Model settings below).

### Local development

```sh
npm ci
npm run build
npm test
npm run demo
```

`npm run demo` builds a throwaway two-commit repository from the checked-in
demo library and runs the whole pipeline against it with canned model
responses, so it needs no key and makes no inference call. Its summary line
ends in `(mocked)` and it reports verified tests. The fixture is trusted
in-repo content; when no isolation sandbox is available the demo runs it
directly, while every normal run fails closed instead.

## Who pays and why

**Target customer.** Teams that maintain TypeScript repositories and review
pull requests: open-source library maintainers taking outside contributions,
and internal platform or product teams where every merge into the default
branch is reviewed. What they buy is reviewer time and regression
protection — tests that fail when behaviour breaks — not coverage numbers.

**The cost of a missed test gap.** A changed function that ships with no test
can break silently: nothing fails until the behaviour is exercised in
production, and the cost of that break is detection, reproduction, fix and
deploy time — plus whatever the broken behaviour costs your users. This
readme deliberately puts no number on that cost; the recorded runs TestGap
kept on real public pull requests, and the figures traced to them, are on
[the business-value page](docs/business-value.md), with a formula you fill in
with your own rates.

**Indicative pricing.** *(indicative, not final — nothing is being sold at
these numbers today)*

- **GitHub Action, bring your own key — no charge from us.** You run the
  action in your CI with your own Fireworks key and pay the provider
  directly. At the tool's approximate public list price for the default
  model ($0.20 per 1M tokens in and out, the table in `src/pricing.ts`), a
  pull request that sends ~50k prompt and ~5k completion tokens costs about
  $0.01 in model time — roughly a cent per pull request.
- **Hosted — an indicative $10 per active private repository per month**,
  public repositories free. A price to react to, not an offer.

## Model settings

**What `auto` means.** The default model request is `auto`, pinned in one
place in `src/config.ts`: each model call goes through the Nexus Auto route,
which routes it to an open-weight model, and the provider reports which model
answered. Because the route chooses per call, the reported model can differ
between runs — and between the calls of one run. What live `auto` runs have
reported is recorded in `docs/runtime-model.md`.

**Pinning a different open-weight model.** Pass a concrete model id instead of
`auto` with `--model <id>` on the CLI, the `model:` input of the GitHub
Action, or the `TESTGAP_MODEL` environment variable. Live runs take an
explicit model — `auto` or a pinned id — and fail when a model call errors or
no tests are generated.

**Where the provider-reported model is shown.** Every run's one-line run log
names the model the responses reported (see `docs/run-log.md`); the Markdown
report and the sticky pull request comment carry a `- model:` line listing the
models the provider reported, and the GitHub Action writes the run log into
the job summary.

- No credential lives in the repository: real model runs read the key from the
  environment only.
- The coding agent itself ran through Fireworks Nexus on the Nexus Auto route;
  the application's own model request defaults to `auto` above.

## Run log

Every run prints one JSON line summarising its model work and outcome — time,
the model id the responses named, tokens, functions mapped, tests generated,
tests passing on head, mutation score, dropped tests. See `docs/run-log.md`.
Set the `TESTGAP_RUN_LOG` environment variable to a path and TestGap appends
each run's line there; the GitHub Action also writes it into the job summary,
and the demo page's recordings carry theirs.

## Live demo

Live demo: [https://testgap-3u7.pages.dev](https://testgap-3u7.pages.dev)

Deployed: 2026-12-16 — [https://testgap-3u7.pages.dev](https://testgap-3u7.pages.dev)

By default the page replays the canonical LIVE run (ky PR 867) under its
recorded-run banner; the demo PR 1–3 recordings stay available and labelled
mocked.

The demo page picks a demo pull request or analyses a pasted public pull
request URL. When no model key is live it falls back to a labelled recording:
the banner says when the run was recorded and whether that recording came from
a real or a mocked run. The demo PR 1–3 recordings are labelled mocked; the
live ky PR 867 recording is labelled LIVE.

A worked example of the full loop on a real public diff, with its captured CLI
output and run-log line, is in
[`examples/real-diffs/ky-pr-867`](examples/real-diffs/ky-pr-867/README.md);
that run was mocked (offline scripted responder, no model call).

A **real live run** on the same input exists in
[`examples/real-diffs/ky-pr-867/live/`](examples/real-diffs/ky-pr-867/live/README.md)
(provider-reported model `glm-5p3`, 20736 tokens, 1 verified test), and the
demo page replays it from its recording
[`web/recordings/pr-867.json`](web/recordings/pr-867.json) under the label
LIVE.

Three more live runs (all with `--model auto`) are recorded alongside their
mocked runs:

- [`examples/real-diffs/is-pr-207/live/`](examples/real-diffs/is-pr-207/live/README.md)
  — LIVE, provider-reported model `deepseek-v4p1-flash-1214-ultrafast`,
  3 tests generated, 2 verified
- [`examples/real-diffs/is-pr-217/live/`](examples/real-diffs/is-pr-217/live/README.md)
  — LIVE, provider-reported model `deepseek-v4p1-flash-1214-ultrafast`,
  1 test generated, 1 verified
- [`examples/real-diffs/ky-pr-877/live/`](examples/real-diffs/ky-pr-877/live/README.md)
  — LIVE (failed), provider-reported model `glm-5p3`, generation failed,
  0 tests generated

When no valid key is available — missing, empty, or rejected by the provider —
the demo does not show an error page: it loads that recorded canonical run and
plays it end to end with a visible banner saying it is a recorded run, not a
live call, with the recording date, the provider-reported model and the reason.
To run live instead, put your own key in the environment (`export
FIREWORKS_API_KEY` from your shell) and run the CLI or the Action; no key is
ever stored in this repository or in the page.

Live PR comments from real model calls that generated tests:

- **live** — demo pull request 2, provider-reported model `glm-5p3`:
  [PR comment](https://github.com/gomyway/testgap-demo/pull/2#issuecomment-7723720354),
  [report](examples/live-pr-runs/pr-2/report.md)
- **live** — demo pull request 3, provider-reported model
  `deepseek-v4p1-flash-1214-ultrafast`:
  [PR comment](https://github.com/gomyway/testgap-demo/pull/3#issuecomment-7723719835),
  [report](examples/live-pr-runs/pr-3/report.md)

The run reports are written from the public comments; the publish step's saved
run logs were not available here. Live runs take an explicit model and fail
when a model call errors or no tests are generated.

## Why TestGap

- It maps the changed functions of a diff and runs an untested analysis, reporting the functions that are untested ([the ky record](examples/real-diffs/ky-pr-867/README.md)).
- It writes Vitest tests for those functions and type-checks them against the project's own tsconfig ([the is record](examples/real-diffs/is-pr-207/README.md)).
- It keeps only tests that pass on head and catch a mutant, so every kept test is shown to catch a real change ([the live report](examples/real-diffs/ky-pr-867/live/report.md), [its run log](examples/real-diffs/ky-pr-867/live/run-log.jsonl)).
- The run log records the model the provider reported and the outcome of each run ([the run-log reference](docs/run-log.md), [a committed run log](examples/real-diffs/remeda-pr-1477/run-log.jsonl)).
- A generated test that survives its mutant is dropped rather than kept ([the mocked ky record](examples/real-diffs/ky-pr-867/README.md)).

## How it was built

Builder and track: solo builder, Startup track; built with Claude Code through Fireworks Nexus (`nexus claude`), Nexus Auto, open-weight models only.

Written by Claude Code through Fireworks Nexus, using `nexus claude` on the
Nexus Auto route with open-weight models. Every commit in this repository
carries its `Nexus-Session` trailer.

The model id the application uses at runtime is recorded in
`docs/runtime-model.md`; the default request is `auto` (the route picks an
open-weight model per call) and `TESTGAP_MODEL` overrides it.

## Limits

- TypeScript sources only; a function counts as tested only when a test
  imports and calls it.
- Mutation checking is deliberately small: at most six single-edit mutants per
  function (comparisons, arithmetic, booleans, numeric literals, returned
  expressions).
- Untrusted code runs only inside a bubblewrap sandbox with a cleared
  environment; without one the run refuses rather than executing it.
- One sticky comment per pull request; model and price figures are labelled
  estimates.
- The demo page is limited to the three demo pull requests for runs and to
  public metadata for pasted pull request URLs.

## AI assistance

Written by Claude Code through Fireworks Nexus on Nexus Auto open-weight
models.

## Prior work

TestGap builds on the public ideas of mutation-tested test generation and
coverage-gap analysis. The implementation here is original to this repository;
no code was copied from another project.

## Licence

MIT, copyright gomyway. See `LICENSE`.
