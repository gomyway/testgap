# TestGap

TestGap finds the TypeScript functions a pull request changed but left
untested, writes Vitest tests for them with Fireworks open-weight models, and
keeps only the tests that pass on the PR head and fail on a mutated copy.

Status: early scaffold. The repository currently ships the project skeleton and
a small library module that later work items grow into the full pipeline.

## Requirements

- Node.js 22 or newer
- npm 10 or newer

## Getting started

From a fresh clone:

```sh
npm ci
npm run build
npm test
```

`npm test` runs the Vitest suite and should report one passing test. `npm run
build` type-checks and emits JavaScript to `dist/`. `npm run lint` type-checks
without emitting.

## Usage

```sh
# list the exported functions a diff touches, as JSON
npx tsx src/cli.ts functions --diff fixtures/basic/pr.diff --root fixtures/basic/head

# summarise how many of them no test imports and calls
npx tsx src/cli.ts analyze --diff fixtures/basic/pr.diff --root fixtures/basic/head
```

## Layout

- `src/` — library code (ESM, strict TypeScript)
- `test/` — Vitest suites
- `.github/workflows/ci.yml` — CI on push and pull request: Node 22, `npm ci`,
  `npm run build`, `npm test`

## How it works

Given a pull request, TestGap:

1. finds the TypeScript functions the change touched that no test exercises;
2. asks Fireworks open-weight models to write Vitest tests for those functions;
3. keeps a generated test only when it passes on the PR head and fails on a
   mutated copy of the function, so the test demonstrably detects a change in
   behaviour.

## AI assistance

Written by Claude Code through Fireworks Nexus on Nexus Auto open-weight
models.

## Prior work

TestGap builds on the public ideas of mutation-tested test generation and
coverage-gap analysis. The scaffolding, the gap-finding module and the test
harness here are original to this repository; no code was copied from another
project.
