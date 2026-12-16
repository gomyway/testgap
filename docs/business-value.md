# Who adopts TestGap and what they save

This page is built only from the recorded real-diff results TestGap kept under
[`examples/real-diffs/`](../examples/real-diffs/): three real pull requests
from public TypeScript repositories that TestGap ran on end to end. Every
number below comes from those records or from an assumption stated beside it;
assumption-based figures are labelled estimates, and nothing else is invented.

## Who adopts it

- **Maintainers of TypeScript libraries.** The three recorded pull requests
  are real changes to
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

| Pull request | Changed functions left untested | Tests generated | Passed on head | Kept after mutation | Tokens |
| --- | --- | --- | --- | --- | --- |
| [is #207](../examples/real-diffs/is-pr-207/) — assertion-message support | 1 (`source/index.ts#assertFalsy`) | 1 | 1 | 0 (dropped: the function can only throw, no mutant site) | 0 |
| [is #217](../examples/real-diffs/is-pr-217/) — minified class detection | 1 (`source/index.ts#isClass`) | 1 | 1 | 0 (dropped: the test checked callability, no mutant changed it) | 0 |
| [ky #877](../examples/real-diffs/ky-pr-877/) — empty-body `parseJson` | 1 (`source/core/Ky.ts#Ky.create`) | 0 (generation failed: the offline placeholder responder cannot import a class method) | 0 | 0 | 0 |

Three things these records establish:

1. **The gap is real and found automatically.** Each of the three real pull
   requests left exactly one changed function with no test that imports and
   calls it, and TestGap identified it from the diff alone — 3 untested
   functions across 3 real pull requests.
2. **The safety net holds.** Two candidate tests were written and passed on
   head, and the mutation check dropped both — one had no mutable site, one
   asserted nothing a mutant would break. No weak test was kept.
3. **The records are honest about their limits.** All three runs used the
   offline mock responder (the run-log lines are labelled `scripted-mock` or
   `mocked`), so they recorded **0 tokens and $0 model cost — no inference
   call was made** — and the run log records finish times, not durations.
   The ky #877 record also shows a reported generation failure rather than a
   silently skipped function.

## What they save (estimate)

Assumptions, stated beside every figure that uses them:

| Assumption | Value | Used for |
| --- | --- | --- |
| Time to hand-write one Vitest test for a changed function | 15 minutes (estimate) | valuing generated candidate tests |
| Reviewer time to notice, per pull request, that a changed function has no test | 5 minutes (estimate) | valuing the automatic gap detection |
| Fully loaded reviewer/engineer cost | $100 per hour (estimate) | converting minutes to money |

Applied to the three recorded pull requests:

- **Gap detection:** 3 untested functions flagged automatically × 5 minutes
  = **15 minutes ≈ $25** (estimate at the assumptions above) of reviewer time
  the maintainers did not have to spend re-deriving test coverage from the
  diffs.
- **Test drafting:** 2 candidate tests written and run on head × 15 minutes
  = **30 minutes ≈ $50** (estimate) of engineering time.
- **Kept tests:** 0. The mutation check dropped both candidates in these
  recorded runs, so the records show **no saving from landed tests** — only
  the detection and drafting above.
- **Model cost recorded:** $0, because the recorded runs are mock-backed and
  made no inference call. A live run's cost depends on the provider's
  pricing and is not recorded in these three examples.

**Total across the three recorded pull requests: about 45 minutes, roughly
$75, of reviewer and engineering time — an estimate computed only from the
recorded results (3 untested functions, 2 candidate tests, 0 kept) and the
three stated assumptions.** Per pull request that is about 15 minutes, or
roughly $25 (estimate).

## Where the records live

- [is #207 record](../examples/real-diffs/is-pr-207/) — change, run results
  and the run-log line.
- [is #217 record](../examples/real-diffs/is-pr-217/) — same.
- [ky #877 record](../examples/real-diffs/ky-pr-877/) — same, including the
  reported generation failure.

Each folder contains the unmodified upstream diff, a README with the run
results, and the run-log JSON line. The diffs are the contributors' own work
(is and ky are MIT-licensed); TestGap's runs on them were recorded as
described above.
