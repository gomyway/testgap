# Real diff: pull request 207 in sindresorhus/is

Licence: MIT. Credit and thanks to the sindresorhus/is contributors; the diff
file here is their change, kept unmodified for reproducibility.

Change: assertion-message support across `assert*` functions in
`source/index.ts`, plus type additions in `source/types.ts`.

TestGap run on this input (mocked responder, labelled mocked):

- changed functions found: 1 (`source/index.ts#assertFalsy`)
- tests generated: 1, type-checked against the project's own tsconfig
- passing on head: 1
- verified by mutation: 0, dropped: 1 — the function can only throw, so the
  mutant generator has no site to mutate
- stages that failed: none

Run log line for the recorded run above:

```json
{"time":"2026-12-15T15:18:48.500Z","model":"scripted-mock","tokens":0,"functionsMapped":1,"testsGenerated":1,"passingOnHead":1,"mutationScore":null,"droppedTests":1}```
