# Real diff: pull request 1917 in mattpocock/sandcastle — LIVE run

Licence: MIT. Credit and thanks to the sandcastle contributors.

- Source link: https://github.com/mattpocock/sandcastle/pull/1917
- Title: fix: stop a stalled origin fetch on worktree reuse instead of timing out
- Base: `eddd8317ad25059480a8ef80a26a82a001cc8291`
- Head (squash merge commit): `2311bc7fdc5930b18eea7e5153a73ad9a7d77f04`
- Date: 2026-12-18 (run-log time `2026-12-18T21:51:34.577Z`)
- TestGap commit: `13b183d56851735ccbd67d3c690a92d1ff1e5357`
- Models reported: `glm-5p3`, `deepseek-v4p1-flash-1214`
- Tokens: `28434` (as `run-log.jsonl` records them)

## Run result (LIVE)

- functions mapped: 12; targets: 2; skipped: 9 (private or tested)
- tests generated: 2, passing on head: 11
- kept test: `src/hostGit.ts#hostGitOutput` caught 2 of 2 mutants, verified: 1
- failed baseline: 1 (`.testgap/getCurrentBranch.testgap.test.ts`), dropped: 0
- repair attempts: 1, repair passes: 1, repaired: 1

## Files

- `STATUS` — the recorded run status and figures
- `SOURCE` — upstream repository, pull request and commit details
- `cli-output.txt` — the CLI's captured output for the run
- `report.md` — the rendered Markdown report, with the recorded run details
- `run-log.jsonl` — the incremental run log events and final run log line
- `hostGitOutput.testgap.test.ts` — the kept generated test file (from
  `.testgap/hostGitOutput.testgap.test.ts` in the run workspace)

The copied output was sanitised only for neutral placeholders: absolute
workspace paths are shown as `<workspace>` and the generated test's git
identity email is `test@localhost`; no figure was changed.
