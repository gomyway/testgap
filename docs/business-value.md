# Who adopts TestGap and what they save

This page is built only from the recorded real-diff results TestGap kept under
[`examples/real-diffs/`](../examples/real-diffs/): four real pull requests
from public TypeScript repositories, with five recorded runs (four
mock-backed, one live). Every number below is read from a `run-log.jsonl`
file under that folder, or from the live run's `report.md` where wall time is
recorded, and links the folder it came from. Nothing is invented.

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

| Pull request | Run | Functions mapped | Tests generated | Passing on head | Dropped | Mutation score | Tokens | Wall time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [is #207](../examples/real-diffs/is-pr-207/) | mocked | 1 | 1 | 1 | 1 | not run (`null`) | 0 | not recorded |
| [is #217](../examples/real-diffs/is-pr-217/) | mocked | 1 | 1 | 1 | 1 | 0 of 1 | 0 | not recorded |
| [ky #877](../examples/real-diffs/ky-pr-877/) | mocked | 1 | 0 (generation failed) | 0 | 0 | not run (`null`) | 0 | not recorded |
| [ky #867](../examples/real-diffs/ky-pr-867/) | mocked | 1 | 1 | 1 | 1 | 0 of 1 | 0 | not recorded |
| [ky #867 live](../examples/real-diffs/ky-pr-867/live/) | LIVE | 1 | 1 | 29 | 0 | 1 of 1 | 19245 | 53084 ms |

Each figure above is copied from the folder's `run-log.jsonl`; the live run's
wall time (53084 ms) is copied from `live/report.md`, the only record that
stores a duration. The mocked run-log lines store finish timestamps, not
durations, so their wall time is marked "not recorded" rather than derived.

**Totals across the five recorded runs:** 5 functions mapped, 4 tests
generated, 32 passing on head, 3 dropped, 19245 tokens. All 19245 tokens come
from the single live run; the four mocked runs recorded 0 tokens because they
made no model call. A total wall time is not given because only one of the
five runs records a duration. The mutation score is shown per run rather than
averaged: three runs never reached the mutation stage (`null`), two mocked
runs evaluated one mutant each and killed neither, and the live run evaluated
one mutant and killed it.

Three things these records establish:

1. **The gap is real and found automatically.** Every one of the four real
   pull requests left exactly one changed function with no test that imports
   and calls it, and TestGap mapped it from the diff alone: 1 function mapped
   per run, 4 pull requests, 5 runs.
2. **The safety net holds.** The four generated candidate tests that ran all
   passed on head; three were dropped (two by the mutation check, one on a
   function with no mutable site — see the per-folder READMEs) and one, in
   the live ky #867 run, survived the check: it killed its one mutant and was
   kept.
3. **The records are honest about their limits.** Four runs used the offline
   mock responder (the run-log lines name `scripted-mock` or `mocked`); the
   one live run recorded the model the provider reported (`glm-5p3` in
   `run-log.jsonl`; `live/report.md` also lists a second reported model),
   19245 tokens, and a wall time of 53084 ms. The live report records no cost
   figure, because its price table has no entry for the reported models. The
   ky #877 run records a reported generation failure rather than a silently
   skipped function.

## What they save (traced figures only)

Per pull request, TestGap did the analysis work automatically: in each of the
four recorded pull requests it mapped 1 changed function that no test called,
and across the five runs it wrote 4 candidate tests and ran them on head.

- **Measured wall time:** the only recorded duration is the live ky #867 run
  at 53084 ms — about 53 seconds, under one minute — from
  [`live/report.md`](../examples/real-diffs/ky-pr-867/live/report.md). No
  other run's wall time is recorded.
- **Work produced across the five recorded runs:** 5 functions mapped, 4
  tests generated, 32 passing on head, 1 verified by mutation (the live
  ky #867 test, which killed its 1 mutant), 3 dropped, 19245 tokens (all in
  the live run).
- **Model cost:** no dollar figure is recorded in any of the files; the live
  report records no cost for the models it reported, and the mocked runs made
  no call (0 tokens).

**Formula for your own saving (no numbers supplied):** saving per pull
request = (minutes you would otherwise spend finding the gap and writing the
test yourself) × (your own hourly cost). Every input is your own rate; this
page contributes no rate and no total.

## Where the records live

- [is #207 record](../examples/real-diffs/is-pr-207/) — diff, results and
  run-log line.
- [is #217 record](../examples/real-diffs/is-pr-217/) — same.
- [ky #877 record](../examples/real-diffs/ky-pr-877/) — same, including the
  reported generation failure.
- [ky #867 record](../examples/real-diffs/ky-pr-867/) — mocked run, diff and
  captured output.
- [ky #867 live record](../examples/real-diffs/ky-pr-867/live/) — the live
  run: run-log line, report with wall time, generated test and captured
  output.

Each folder contains the unmodified upstream diff and its recorded outputs.
The diffs are the contributors' own work (is and ky are MIT-licensed);
TestGap's runs on them were recorded as described above.
