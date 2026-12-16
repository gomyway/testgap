<!-- testgap -->

### TestGap

1 generated, 16 pass on head, 1 verified, 0 dropped

<details>
<summary><code>source/index.ts#isClass</code> — kept <code>.testgap/isClass.testgap.test.ts</code></summary>

Caught 1 of 1 mutants:

- `source/index.ts#isClass#m1` (return undefined instead of the expression) at source/index.ts:421

```ts
import {describe, it, expect} from 'vitest';
import {isClass} from '../source/index.js';

describe('isClass', () => {
	it('returns true for class declarations', () => {
		class Foo {}

		expect(isClass(Foo)).toBe(true);
	});

	it('returns true for class expressions', () => {
		const Foo = class {};

		expect(isClass(Foo)).toBe(true);
	});

	it('returns true for anonymous class expressions', () => {
		const Foo = class {};

		expect(isClass(Foo)).toBe(true);
	});

	it('returns true for classes with inheritance', () => {
		class Base {}
		class Derived extends Base {}

		expect(isClass(Derived)).toBe(true);
	});

	it('returns true for class expressions with inheritance', () => {
		class Base {}
		const Derived = class extends Base {};

		expect(isClass(Derived)).toBe(true);
	});

	it('returns true for minified class syntax without whitespace before the body', () => {
		const Foo = class{};

		expect(isClass(Foo)).toBe(true);
	});

	it('returns false for regular function declarations', () => {
		function foo() {}

		expect(isClass(foo)).toBe(false);
	});

	it('returns false for regular function expressions', () => {
		const foo = function () {};

		expect(isClass(foo)).toBe(false);
	});

	it('returns false for arrow functions', () => {
		const foo = () => {};

		expect(isClass(foo)).toBe(false);
	});

	it('returns false for async functions', () => {
		async function foo() {}

		expect(isClass(foo)).toBe(false);
	});

	it('returns false for generator functions', () => {
		function* foo() {}

		expect(isClass(foo)).toBe(false);
	});

	it('returns false for async generator functions', () => {
		async function* foo() {}

		expect(isClass(foo)).toBe(false);
	});

	it('returns false for bound functions', () => {
		function foo() {}
		const bound = foo.bind(null);

		expect(isClass(bound)).toBe(false);
	});

	it('returns false for built-in constructor functions', () => {
		expect(isClass(Array)).toBe(false);
		expect(isClass(Object)).toBe(false);
		expect(isClass(Date)).toBe(false);
	});

	it('returns false for non-function values', () => {
		expect(isClass(null)).toBe(false);
		expect(isClass(undefined)).toBe(false);
		expect(isClass(0)).toBe(false);
		expect(isClass('')).toBe(false);
		expect(isClass(true)).toBe(false);
		expect(isClass({})).toBe(false);
		expect(isClass([])).toBe(false);
		expect(isClass(Symbol('x'))).toBe(false);
		expect(isClass(new Date())).toBe(false);
		expect(isClass(/regex/)).toBe(false);
		expect(isClass(new Map())).toBe(false);
		expect(isClass(new Set())).toBe(false);
	});

	it('returns false for non-function objects with a class-like toString', () => {
		const fakeClassLikeObject = {
			toString: () => 'class Fake {}',
		};

		expect(isClass(fakeClassLikeObject)).toBe(false);
	});
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- Model reported by the provider: `deepseek-v4p1-flash-1214-ultrafast`
- tokens: 19164
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 49316 ms
- version: 0.1.0

## Recorded run

- run date: 2026-12-16 (run-log time `2026-12-16T15:47:20.587Z`)
- provider-reported model: `deepseek-v4p1-flash-1214-ultrafast` (as `run-log.jsonl` prints it)
- run log: [`run-log.jsonl`](run-log.jsonl)
