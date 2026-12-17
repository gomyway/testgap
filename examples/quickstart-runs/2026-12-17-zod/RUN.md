# Quickstart run: zod, 2026-12-17 — STATUS PASS

A clean-checkout walkthrough of the TestGap README **Quickstart**, exactly as
written: the `npx` command, then the GitHub Action steps as far as they can
run outside GitHub. Everything ran from a new empty scratch folder with an
empty `HOME` and `FIREWORKS_API_KEY` unset, on a fresh shallow clone of a
public, permissively licensed TypeScript repository never used by TestGap
before.

- Analysed repository: https://github.com/colinhacks/zod
- Licence: MIT
- Pinned commit (shallow clone, default branch): `e3309646b9165cffa3e0af305d9c01f6167bc2da`
  (its latest commit at clone time, dated 2026-12-14)
- TestGap quickstart source: README Quickstart; the published action ref the
  quickstart pulls resolved to `gomyway/testgap@public-main` at
  `f187d96e22b8b2dc644a85675a5fafc19275f533` (verified below)

## Step 0 — fresh shallow clone of the analysed repo

Command: `git clone --depth 1 https://github.com/colinhacks/zod.git`

- exit code: 0
- trimmed output: `Cloning into 'zod'...`; the working tree has TypeScript
  source (`packages/zod/src/index.ts` and friends) and
  `packages/zod/package.json` declares `"license": "MIT"`.

## Step 1 — the npx command (README Quickstart)

Command: `npx --yes github:gomyway/testgap --help`
(environment: empty `HOME`, `FIREWORKS_API_KEY` unset)

- First run: **exit code 254** with an npm error — trimmed:
  `npm error code ENOENT / npm error syscall lstat / npm error path <npm prefix>/lib / npm error enoent ENOENT: no such file or directory, lstat '<npm prefix>/lib'`.
  This host's node install derives npm's prefix from its own location, that
  prefix directory is read-only and has no `lib/` subdirectory, so npm aborts
  before fetching anything. It is a host defect, not a docs or CLI defect (a
  normal writable node install has `<prefix>/lib`); see the friction list.
- Host workaround applied (documented here, nothing changed in this repo):
  re-run the same documented command with `NPM_CONFIG_PREFIX` pointing at a
  scratch prefix that contains a `lib/` directory.
- Second run: **exit code 0**, trimmed output (start and end):

  ```text
  usage: testgap <functions|analyze|generate|run|ping> [options]

  Commands:
    run         diff base...head, generate tests for changed-but-untested
                functions, run them on head and keep only bug-catching tests
    generate    write a Vitest file per changed-but-untested function
    analyze     print how many changed functions are untested
    functions   print the changed functions as JSON
    ping        send one tiny completion and print model, tokens, duration

  Options:
    --base <ref>          base of the diff (default origin/main; run only)
    ...
    --help                show this help

  Model requests go to the OpenAI-compatible Fireworks chat completions API.
  The key is read only from FIREWORKS_API_KEY.
  ```

  The command fetched the published repository over git, resolved its pinned
  default branch, and ran the CLI's help with no install step and no key.

## Step 2 — the GitHub Action steps, as far as they run outside GitHub

Documented step: "Copy that file into `.github/workflows/` of the repository
you want to analyse" (the complete workflow is `examples/testgap.yml` in the
TestGap repository, also shown inline in the README).

Command (from a TestGap checkout, run inside the zod clone):

```sh
mkdir -p .github/workflows
cp examples/testgap.yml .github/workflows/testgap.yml
```

- exit code: 0
- the copied file parses as a complete workflow: name `TestGap`, trigger
  `pull_request` only, one job `testgap`
- the workflow passes `fireworks-api-key`, `model: auto` and `github-token`;
  the fetched published package's `action.yml` defines all of them (name
  `TestGap`, inputs `base-sha`, `fireworks-api-key`, `github-token`,
  `head-sha`, `max-functions`, `mock-responses`, `model`, `pr-number`)
- the published action ref exists: `git ls-remote` on the TestGap repository
  shows `refs/heads/public-main` at
  `f187d96e22b8b2dc644a85675a5fafc19275f533`, exit code 0 — the same revision
  the npx run fetched

Steps that only run on GitHub (not run here, per the README's own scoping):

- adding the `FIREWORKS_API_KEY` repository secret — a repository-settings
  action on GitHub, not a local command;
- the workflow run itself — it triggers on `pull_request` events on GitHub
  Actions, and the trusted published action comments one sticky report on the
  pull request and writes the job summary;
- the demo-repository paragraph (`gomyway/testgap-demo` dispatching the
  action with its boolean `live` input) — a `workflow_dispatch` on GitHub.

## Friction found and fixed

1. **The npx quickstart failed on this host before fetching anything**
   (exit 254, npm `ENOENT lstat <npm prefix>/lib`). The host's node install
   derives npm's prefix from its own read-only location, which lacks `lib/`.
   Fix on the host only: point `NPM_CONFIG_PREFIX` at a scratch prefix that
   contains `lib/`; the documented command then runs as written. No docs or
   CLI change is warranted — on a machine with a normal, writable node
   install the command works unchanged (verified earlier by installing the
   same git package into a temporary npm prefix).
2. No other step failed, was unclear, or differed from the documentation; no
   repository changes were needed for the quickstart to run end to end.

## Verdict

STATUS **PASS**: the README quickstart runs end to end from a clean checkout —
the npx command exits 0 and prints the CLI usage with no key, and the GitHub
Action steps that can run outside GitHub (copying the workflow, validating
it, and confirming the published action ref and its inputs) all succeed; the
remaining steps are GitHub-only by their nature.

No line in this log carries a hostname, an absolute path, an account id or
anything key-like; local paths are shown as `<scratch>`/`<npm prefix>`
placeholders.
