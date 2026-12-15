# Real diff: pull request 217 in sindresorhus/is

Licence: MIT. Credit and thanks to the sindresorhus/is contributors; the diff
file here is their change, kept unmodified for reproducibility.

Change: `isClass` in `source/index.ts` detects minified class expressions.

TestGap run on this input (mocked responder, labelled mocked):

- changed functions found: 1 (`source/index.ts#isClass`)
- tests generated: 1, type-checked against the project's own tsconfig
- passing on head: 1
- verified by mutation: 0, dropped: 1 — the placeholder offline test checks
  callability, which no mutant changes; a real behavioural test would be
  checked against the same single mutant
- stages that failed: none
