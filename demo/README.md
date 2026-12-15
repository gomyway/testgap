# TestGap demo library

This directory is exported as the root of the `gomyway/testgap-demo`
repository, so every path below is repository-root relative:

```
src/                      pricing and coupon library with its Vitest suite
mocks/                    trusted canned model responses (mock-backed demo)
.github/workflows/testgap.yml
```

The demo shows TestGap on three pull request branches of the demo repository:

| branch | change | expected |
| --- | --- | --- |
| `demo-pr-1` | two functions changed, tests updated | nothing to add |
| `demo-pr-2` | two new pure functions without tests | tests verified against mutants |
| `demo-pr-3` | one new function whose naive test is vacuous | the test is dropped |

## Workflow

`.github/workflows/testgap.yml` runs on `workflow_dispatch` with a single `pr`
input. It:

1. checks out the workflow revision without persisting credentials;
2. reads that pull request's `baseRefOid`, `headRefOid` and `headRefName` from
   one `gh pr view` response, after validating the number and both full SHAs;
3. copies the trusted mock fixture for that branch to a fixed runner-temp file
   before any PR code is checked out;
4. checks out the PR head, again without persisted credentials;
5. runs the trusted published action (`gomyway/testgap@public-main`) with the
   validated number, SHAs and the preserved mock file.

Demo runs are mock-backed: the action receives a placeholder key input and the
canned responses, so no inference call is made. Untrusted PR code is still
executed only inside the action's isolation sandbox.

## Running locally (mock only)

From the repository that contains this directory as `demo/`:

```sh
npm run build
node dist/cli.js run --diff pr-2.diff --root demo --mock demo/mocks/pr-2-responses.json
```
