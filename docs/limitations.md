# Known limitations

## Live retry run on ky PR 880 did not keep a test — 2026-12-17

- Pull request: https://github.com/sindresorhus/ky/pull/880 (sindresorhus/ky,
  MIT; head `0bda554d448c1b57c17a5c18114432c02465d467`)
- Retry behaviour seen: the first attempt on
  `deepseek-v4p1-flash-1214-ultrafast` hit `finish_reason: length` with
  11134 tokens; the empty/cut-off retry fired once (`retry_count` 1, raised
  `max_tokens` to 32768 with low reasoning effort), and the second attempt on
  the same model finished with `finish_reason: stop` and a non-empty answer
  (29361 tokens, 40495 tokens in total). The earlier empty-answer failure did
  not recur.
- Real failure reason: the one generated test for `deepMergeInternal` failed
  on the unchanged head (`AssertionError: expected function to throw`), so it
  was dropped at the baseline check and no mutants were run; 0 tests were
  kept. A rerun with `glm-5p3` also failed: the repaired test still had a
  type error (TS2741) and was dropped. The run gate of at least one kept test
  was not met.
