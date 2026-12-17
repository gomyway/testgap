# Known limitations

## Live run on ky PR 880 kept no test

- Pull request: https://github.com/sindresorhus/ky/pull/880
- Committed PASS record for the same pull request:
  [`examples/real-diffs/ky-pr-880/`](../examples/real-diffs/ky-pr-880/)
- Limitation: a generated test can fail on the unchanged head, or keep a type
  error that the repair passes do not fix. Such tests are dropped, and that
  run reports FAILED. A cut-off answer is recovered by the automatic retry,
  but no test was kept for that pull request.
