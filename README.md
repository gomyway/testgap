# TestGap

TestGap finds the TypeScript functions a pull request changed but left
untested, writes Vitest tests for them with Fireworks open-weight models, and
keeps only the tests that pass on the PR head and fail on a mutated copy.

Status: working CLI. The package builds to `dist/cli.js`, runs on git refs and
ships as an npm tarball.

## Requirements

- Node.js 22 or newer
- npm 10 or newer
- `git` (for the `--base`/`--head` mode)

## Getting started

From a fresh clone:

```sh
npm ci
npm run build
npm test
```

`npm run build` bundles the CLI to `dist/cli.js`. `npm test` runs the Vitest
suite. `npm run lint` type-checks without emitting.

## Usage

From a checkout of a repository:

```sh
# diff origin/main...HEAD and run the whole pipeline
npx testgap run --base origin/main --head HEAD

# limit how many functions are analysed
npx testgap run --base origin/main --max-functions 5

# render a Markdown report, or JSON, instead of the line output
npx testgap run --base origin/main --format md --out report.md

# help
npx testgap --help
```

With a saved unified diff instead of git refs:

```sh
# list the exported functions a diff touches, as JSON
npx tsx src/cli.ts functions --diff fixtures/basic/pr.diff --root fixtures/basic/head

# summarise how many of them no test imports and calls
npx tsx src/cli.ts analyze --diff fixtures/basic/pr.diff --root fixtures/basic/head

# send one tiny completion and print model, tokens and duration
npx tsx src/cli.ts ping

# same, answered from a canned response instead of the network
npx tsx src/cli.ts ping --mock fixtures/mock/ping-response.json

# write a Vitest file for each untested changed function
npx tsx src/cli.ts generate \
  --diff fixtures/basic/pr.diff --root fixtures/basic/head \
  --mock fixtures/mock/generate-responses.json

# generate, then run the generated tests on the head tree
npx tsx src/cli.ts run \
  --diff fixtures/basic/pr.diff --root fixtures/basic/head \
  --mock fixtures/mock/generate-responses.json --no-mutate
```

## GitHub Action

`action.yml` runs the pipeline on `pull_request`. It fetches the PR base,
analyses the checked-out head, creates or updates one sticky report comment
(marked `<!-- testgap-action -->`) and writes the job summary. Model or API
errors produce a warning and never fail the pull request.

```yaml
permissions:
  contents: read
  pull-requests: write
steps:
  - uses: actions/checkout@v4
    with:
      fetch-depth: 0
  - uses: your-org/testgap@v1
    with:
      fireworks-api-key: ${{ secrets.FIREWORKS_API_KEY }}
      github-token: ${{ secrets.GITHUB_TOKEN }}
```

The complete short workflow is `examples/testgap.yml`: it checks out the PR
with `persist-credentials: false` and uses the trusted published action
(`gomyway/testgap@public-main`; pin the published commit SHA in production),
never a copy of the action from the pull request. The action bundle is the
committed `dist/action.js` (runtime `node20`).

Untrusted code — the PR's modules and the generated tests — runs only inside
bubblewrap: every namespace unshared (network included), the host filesystem
mostly absent, the runtime and the action's own files read-only, a
loopback-only `/etc/hosts`, the disposable workspace as the only writable
tree, and a cleared environment. Without a working sandbox the action fails
closed: it warns and records that nothing ran. The GitHub token never reaches
the child process; only the action itself reads it, to find its own comment
and to update only that one.

Vitest cannot be bundled, so the action installs its own pinned dependencies
(`npm ci --ignore-scripts --omit=dev`) from its committed lockfile when they
are absent; TypeScript stays an external runtime dependency resolved the same
way.

## Demo and packaging

`npm run demo` builds a throwaway two-commit repository from
`fixtures/basic/base` and `fixtures/basic/head` with
`scripts/fixture-repo.sh`, then runs `testgap run --base HEAD~1` on it with
canned model responses, so it needs no key and no network. The script refuses
a destination that is not empty, so the demo is repeatable.

`npm pack` produces an installable tarball. The declared dependencies
(`typescript`, `vitest`) are resolved through Node's own resolver, so the
installed package works with hoisted `node_modules`, and the `testgap` binary
works through the npm bin symlink.

`generate` writes one `<function>.testgap.test.ts` per untested function under
`.testgap/` inside the analysed root, type-checks each file with `tsc --noEmit`
and gives a failed file one repair retry with the compiler errors fed back.
When two changed functions share a name, the file name gains a slug of the
function id so each function still gets exactly one file. The mock run above
labels its summary `(mocked)`.

`run` generates the tests inside a throwaway copy of the analysed tree and
spawns `vitest run --reporter=json` there, limited to the
`.testgap/**/*.testgap.test.ts` files, with a 120 s limit. The analysed tree is
left byte-for-byte unchanged: no generated file, Vitest cache or report lands
in it. It prints one line per test and a summary
`N generated, M pass on head, V verified, D dropped`.

A generated test is kept only when it passes on the unchanged head and fails
on at least one mutant of its target function (`src/mutate.ts` makes up to six
single-edit mutants per function: flipped comparisons and arithmetic, flipped
booleans, numeric literals changed by one, and returned expressions replaced
by `undefined`). A test that fails on the unchanged head is reported as a
failed baseline, is never checked against mutants, and makes the command exit
nonzero. A file that fails to collect, a missing report or a failing test also
exits nonzero with a diagnostic. `--no-mutate` skips the mutation stage.

`--format md` or `--format json` renders a report instead of the line output:
it opens with an HTML marker and a `TestGap` heading, gives one collapsible
`<details>` block per verified test (its source, the mutants it caught and
their `file:line`), lists every dropped test with its reason, and ends with a
footer naming the model(s) the provider actually reported, token usage
(including repair attempts), the estimated cost (unknown pricing stays
unknown), duration and version. `--out <path>` writes the report to a file.

`ping` exits 2 with `FIREWORKS_API_KEY not set` when the key is absent. When
`--mock` is used the output line ends in `(mocked)` so the evidence is never
mistaken for a live call.

## Models and configuration

- `TESTGAP_MODEL` — model id. Defaults to
  `accounts/fireworks/models/llama-v3p1-8b-instruct`, an open-weight model
  served by Fireworks. The Fireworks chat completions API takes open-weight
  model ids under `accounts/fireworks/models/`; a Nexus Auto routing id is not
  a Fireworks model id, so it is not used here.
- `FIREWORKS_API_KEY` — read only from the environment; never stored in the
  repository.
- `TESTGAP_FIREWORKS_BASE_URL` — optional override of the API base URL, for
  example when pointing the client at a local mock server.

Requests to `chat/completions` are retried with exponential backoff on HTTP 429
and 5xx; other failures are raised immediately.

## Cost

`src/pricing.ts` provides a labelled estimate only: approximate public list
prices in US dollars per million tokens, for budgeting and display. The
provider's invoice is authoritative, and models without a price entry get no
estimate rather than a guess.

## Layout

- `src/` — library code (ESM, strict TypeScript)
- `test/` — Vitest suites
- `.github/workflows/ci.yml` — CI on push and pull request: Node 22, `npm ci`,
  `npm run build`, `npm test`

## How it works

Given a pull request, TestGap:

1. finds the TypeScript functions the change touched that no test exercises;
2. asks Fireworks open-weight models to write Vitest tests for those functions;
3. keeps a generated test only when it passes on the PR head and fails on a
   mutated copy of the function, so the test demonstrably detects a change in
   behaviour.

## AI assistance

Written by Claude Code through Fireworks Nexus on Nexus Auto open-weight
models.

## Prior work

TestGap builds on the public ideas of mutation-tested test generation and
coverage-gap analysis. The scaffolding, the gap-finding module and the test
harness here are original to this repository; no code was copied from another
project.
