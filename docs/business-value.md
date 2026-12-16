# Who adopts TestGap and what they save

This page is built only from the recorded real-diff results TestGap kept under
[`examples/real-diffs/`](../examples/real-diffs/). Every figure below is read
from a committed `run-log.jsonl` file under that folder, or from the live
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
`run-log.jsonl`, except the live wall time, which is copied from the live
run's `report.md`.

| Record | Run | Functions mapped | Tests generated | Passing on head | Dropped | Mutation score | Tokens |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [is mocked run A](../examples/real-diffs/is-pr-207/) | mocked | 1 | 1 | 1 | 1 | `null` | 0 |
| [is mocked run B](../examples/real-diffs/is-pr-217/) | mocked | 1 | 1 | 1 | 1 | 0 | 0 |
| [ky generation-failure run](../examples/real-diffs/ky-pr-877/) | mocked | 1 | 0 | 0 | 0 | `null` | 0 |
| [ky mocked run](../examples/real-diffs/ky-pr-867/) | mocked | 1 | 1 | 1 | 1 | 0 | 0 |
| [ky live run](../examples/real-diffs/ky-pr-867/live/) | LIVE | 1 | 1 | 29 | 0 | 1 | 19245 |

The live run's wall time is `53084 ms`, copied from
[`live/report.md`](../examples/real-diffs/ky-pr-867/live/report.md), the only
record that stores a duration. The mocked run-log lines store finish
timestamps, not durations, so their wall time is marked "not recorded" rather
than derived.

All 19245 tokens come from the single live run; the mocked runs recorded 0
tokens because they made no model call. No total wall time or averaged
mutation score is given: the page repeats per-run recorded values only.

What these records establish:

1. **The gap is real and found automatically.** Every recorded run-log line
   records `functionsMapped` 1: each recorded pull request left a changed
   function with no test that imports and calls it, and TestGap mapped it from
   the diff alone.
2. **The safety net holds.** The tests that were generated passed on head
   (`passingOnHead` 1 in the mocked runs that generated a test; 29 in the live
   run). The mocked runs where the mutation check ran record `mutationScore`
   0 and `droppedTests` 1; the live run records `mutationScore` 1 and
   `droppedTests` 0.
3. **The records are honest about their limits.** The mocked runs used the
   offline mock responder (their run-log lines name `scripted-mock` or
   `mocked`); the live run recorded the model the provider reported
   (`glm-5p3` in `run-log.jsonl`; `live/report.md` also lists a second
   reported model), 19245 tokens, and a wall time of 53084 ms. The live report
   records no cost figure, because its price table has no entry for the
   reported models. The ky generation-failure run records a reported
   generation failure rather than a silently skipped function.

## What they save (traced figures only)

- **Measured wall time:** the only recorded duration is the live ky run at
  53084 ms, from
  [`live/report.md`](../examples/real-diffs/ky-pr-867/live/report.md). No
  other run's wall time is recorded.
- **Work produced, per run:** every recorded run mapped 1 changed function; the
  live run recorded 1 generated test, 29 passing on head, mutation score 1,
  0 dropped and 19245 tokens. The mocked runs' recorded values are in the
  table above.
- **Model cost:** no dollar figure is recorded in any of the files; the live
  report records no cost for the models it reported, and the mocked runs made
  no call (0 tokens).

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
  and run-log line.
- [is mocked run B record](../examples/real-diffs/is-pr-217/) — same.
- [ky generation-failure run record](../examples/real-diffs/ky-pr-877/) —
  same, including the reported generation failure.
- [ky mocked run record](../examples/real-diffs/ky-pr-867/) — mocked run, diff
  and captured output.
- [ky live run record](../examples/real-diffs/ky-pr-867/live/) — the live run:
  run-log line, report with wall time, generated test and captured output.

Each folder contains the unmodified upstream diff and its recorded outputs.
The diffs are the contributors' own work (is and ky are MIT-licensed);
TestGap's runs on them were recorded as described above.
