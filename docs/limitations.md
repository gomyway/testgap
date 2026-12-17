# Known limitations

## Live retry run on ky PR 880 did not keep a test — 2026-12-17

- Pull request: https://github.com/sindresorhus/ky/pull/880
- Limitation: the first model answer can be cut off at the token limit
  (`finish_reason: length`), and an automatic retry recovers a non-empty
  answer. Even then, a generated test can still fail on the unchanged head,
  or keep a compile error after the single repair pass, so no test is kept
  for that pull request.
