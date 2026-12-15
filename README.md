# TestGap

TestGap finds the TypeScript functions a pull request changed but left
untested, writes Vitest tests for them with Fireworks open-weight models, and
keeps only the tests that pass on the PR head and fail on a mutated copy.

Status: early scaffold.
