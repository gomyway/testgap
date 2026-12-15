# Real diff: pull request 877 in sindresorhus/ky

Licence: MIT. Credit and thanks to the ky contributors; the diff file here is
their change, kept unmodified for reproducibility.

Change: `parseJson` handling of empty bodies, touching the `Ky` class methods
in `source/core/Ky.ts` and types.

TestGap run on this input (mocked responder, labelled mocked):

- changed functions found: 1 (`source/core/Ky.ts#Ky.create`, a class method)
- stages that failed: generation — the offline placeholder responder cannot
  write a valid import for a class method, so the pipeline reported a
  generation failure; a real model run would attempt a real test
- no test ran, so nothing passed on head and nothing was verified

The pipeline itself handled the input: the diff parsed, the class method was
found, the failure was reported and counted.
