# TestGap

TestGap is for reviewers and maintainers of TypeScript repos who want tests for
a pull request diff.

**Who this is for:** developers and reviewers of TypeScript pull requests.

**The problem:** a pull request changes functions and merges without any test
that would notice if that behaviour broke. Coverage says the lines ran;
nothing says a test would fail if the function were wrong. TestGap closes that
gap: it finds the changed functions a pull request left untested, writes
Vitest tests for them with Fireworks open-weight models, and keeps only the
tests that pass on the pull request head **and** fail on a mutated copy of the
function.

## Quick start

### GitHub Action

Copy `examples/testgap.yml`. It checks out the pull request without persisting
credentials and runs the trusted published action, which comments one sticky
report on the pull request and writes the job summary.

```yaml
permissions:
  contents: read
  pull-requests: write
steps:
  - uses: actions/checkout@v4
    with:
      fetch-depth: 0
      persist-credentials: false
  - uses: gomyway/testgap@public-main
    with:
      fireworks-api-key: ${{ secrets.FIREWORKS_API_KEY }}
      github-token: ${{ secrets.GITHUB_TOKEN }}
```

### CLI

From a checkout of the repository you want to analyse:

```sh
npm install -g testgap
testgap run --base origin/main --head HEAD --format md
```

Real model runs need a Fireworks API key in the environment: put it in your
shell and `export FIREWORKS_API_KEY` before running. Nothing is read from a
file, and no credential is stored in the repository. `--format md` or
`--format json` renders a report instead of the line output, and `--out`
writes it to a path.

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

## Model settings

- The runtime model id is pinned in one place, `src/config.ts`, and recorded
  in `docs/runtime-model.md` (which id the runtime accepted and what the
  response reported, per probe date). Override it for a run with the
  `TESTGAP_MODEL` environment variable.
- No credential lives in the repository: real model runs read the key from the
  environment only.
- The coding agent itself ran through Fireworks Nexus on the Nexus Auto route;
  the application's own model id is the pinned default above.

## Run log

Every run prints one JSON line summarising its model work and outcome — time,
the model id the responses named, tokens, functions mapped, tests generated,
tests passing on head, mutation score, dropped tests. See `docs/run-log.md`.
Set the `TESTGAP_RUN_LOG` environment variable to a path and TestGap appends
each run's line there; the GitHub Action also writes it into the job summary,
and the demo page's recordings carry theirs.

## Live demo

Live demo: https://testgap-3u7.pages.dev

The demo page picks a demo pull request or analyses a pasted public pull
request URL. When no model key is live it falls back to a labelled recording:
the banner says when the run was recorded and whether that recording came from
a real or a mocked run. The recordings shipped today are labelled mocked.

## How it was built

Written by Claude Code through Fireworks Nexus, using `nexus claude` on the
Nexus Auto route with open-weight models. Every commit in this repository
carries its `Nexus-Session` trailer.

The model id the application uses at runtime is recorded in
`docs/runtime-model.md`; the default is an open-weight model id under the
provider's model namespace and `TESTGAP_MODEL` overrides it.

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
