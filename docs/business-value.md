# Who adopts TestGap and what they save

This page is built only from the recorded real-diff results TestGap kept under
[`examples/real-diffs/`](../examples/real-diffs/). Every figure below is read
from a committed `run-log.jsonl` file under that folder, or from a live
run's committed `report.md` where wall time is recorded, and links the folder
it came from. Nothing is invented.

## Who adopts it

- **Maintainers of TypeScript libraries.** The recorded pull requests are
  real changes to
  [sindresorhus/is](https://github.com/sindresorhus/is) and
  [sindresorhus/ky](https://github.com/sindresorhus/ky) — libraries with many
  outside contributors, where a maintainer reviews diffs they did not write
  and cannot hold every changed function in their head.
- **Small teams that review pull requests.** Teams of a handful of engineers
  merging into a shared TypeScript repository, where review is the last line
  of defence and reviewer attention is the scarcest resource.

## The problem they have

A pull request changes a function and merges without any test that would
notice if that behaviour broke. Line coverage cannot tell: it says the lines
ran, not that a test asserts what they should do. Finding the gap by hand
means re-deriving, for every diff, which changed functions are imported and
called by an existing test — work reviewers routinely skip under time
pressure.

## What the recorded runs show

Each row is one recorded run; every value is copied from that run's
`run-log.jsonl`, except the live wall times, which are copied from each live
run's `report.md`.

| Record | Run | Functions mapped | Tests generated | Passing on head | Dropped | Mutation score | Tokens |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [is mocked run A](../examples/real-diffs/is-pr-207/) | mocked | 1 | 1 | 1 | 1 | `null` | 0 |
| [is mocked run B](../examples/real-diffs/is-pr-217/) | mocked | 1 | 1 | 1 | 1 | 0 | 0 |
| [ky generation-failure run](../examples/real-diffs/ky-pr-877/) | mocked | 1 | 0 | 0 | 0 | `null` | 0 |
| [ky mocked run](../examples/real-diffs/ky-pr-867/) | mocked | 1 | 1 | 1 | 1 | 0 | 0 |
| [ky live run](../examples/real-diffs/ky-pr-867/live/) | LIVE | 1 | 1 | 23 | 0 | 1 | 20736 |
| [is live run A](../examples/real-diffs/is-pr-207/live/) | LIVE | 3 | 3 | 17 | 1 | 1 | 50390 |
| [is live run B](../examples/real-diffs/is-pr-217/live/) | LIVE | 1 | 1 | 16 | 0 | 1 | 19164 |
| [ky generation-failure live run](../examples/real-diffs/ky-pr-877/live/) | LIVE (failed) | 1 | 0 | 0 | 0 | `null` | 14908 |

Recorded wall times, each copied from its live run's `report.md`: `62591 ms`
for the ky live run, `28902 ms` for is live run A, `49316 ms` for is live run
B and `89639 ms` for the ky generation-failure live run. The mocked run-log
lines store finish timestamps, not durations, so their wall time is marked
"not recorded" rather than derived.

The mocked runs recorded 0 tokens because they made no model call; the live
runs recorded the token values shown in the table. No total wall time or
averaged mutation score is given: the page repeats per-run recorded values
only.

What these records establish:

1. **The gap is real and found automatically.** Every recorded run-log line
   records `functionsMapped` 1 or 3: each recorded pull request left changed
   functions with no test that imports and calls them, and TestGap mapped them
   from the diff alone.
2. **The safety net holds.** The tests that were generated passed on head
   (`passingOnHead` values in the table). The mocked runs where the mutation
   check ran record `mutationScore` 0; the live runs that generated tests
   record `mutationScore` 1; the ky generation-failure live run records
   `testsGenerated` 0.
3. **The records are honest about their limits.** The mocked runs used the
   offline mock responder (their run-log lines name `scripted-mock` or
   `mocked`); the live runs recorded the models the provider reported
   (`glm-5p3` and `deepseek-v4p1-flash-1214-ultrafast` in `run-log.jsonl`),
   the token values in the table, and the wall times above. The ky
   generation-failure live run records an empty answer (finish_reason length)
   and a type-check failure rather than a silently skipped function. The live
   reports record no cost figure, because their price tables have no entry for
   the reported models.

## What they save (traced figures only)

- **Measured wall time:** recorded durations are `62591 ms` (ky live run),
  `28902 ms` (is live run A), `49316 ms` (is live run B) and `89639 ms` (ky
  generation-failure live run), each from its live `report.md`. No mocked
  run's wall time is recorded.
- **Work produced, per run:** the live runs recorded `functionsMapped` 3, 1
  and 1 and `passingOnHead` 17, 16 and 23 across the three successful live
  runs, with `mutationScore` 1 in each; the ky live run recorded 20736 tokens,
  is live run A 50390 tokens, is live run B 19164 tokens and the ky
  generation-failure live run 14908 tokens. The mocked runs' recorded values
  are in the table above.
- **Model cost:** no dollar figure is recorded in any of the files; the live
  reports record no cost for the models they reported, and the mocked runs
  made no call (0 tokens).

**Formula for your own saving (no numbers supplied):** saving per pull
request = (minutes you would otherwise spend finding the gap and writing the
test yourself) × (your own hourly cost). Every input is your own rate; this
page contributes no rate and no total.

Sample output from a mocked run (illustration only; its numbers are not used
in any claim above):

```
1 generated, 1 pass on head, 0 verified, 1 dropped (mocked)
{"time":"2026-12-15T19:18:27.285Z","model":"scripted-mock","tokens":0,"functionsMapped":1,"testsGenerated":1,"passingOnHead":1,"mutationScore":0,"droppedTests":1,"truncated":0}
```

## Where the records live

- [is mocked run A record](../examples/real-diffs/is-pr-207/) — diff, results
  and run-log line; its [live run](../examples/real-diffs/is-pr-207/live/) is
  kept alongside.
- [is mocked run B record](../examples/real-diffs/is-pr-217/) — same; its
  [live run](../examples/real-diffs/is-pr-217/live/) is kept alongside.
- [ky generation-failure run record](../examples/real-diffs/ky-pr-877/) —
  same, including the reported generation failure; its
  [live run](../examples/real-diffs/ky-pr-877/live/) is kept alongside.
- [ky mocked run record](../examples/real-diffs/ky-pr-867/) — mocked run, diff
  and captured output.
- [ky live run record](../examples/real-diffs/ky-pr-867/live/) — the live run:
  run-log line, report with wall time, generated test and captured output.

Each folder contains the unmodified upstream diff and its recorded outputs.
The diffs are the contributors' own work (is and ky are MIT-licensed);
TestGap's runs on them were recorded as described above.
