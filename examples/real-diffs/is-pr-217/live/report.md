<!-- testgap -->

### TestGap

1 generated, 11 pass on head, 1 verified, 0 dropped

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
		const AnonymousClass = class {};
		const NamedClass = class NamedClass {};
		expect(isClass(AnonymousClass)).toBe(true);
		expect(isClass(NamedClass)).toBe(true);
	});

	it('returns true for classes with extends', () => {
		class Base {}
		class Derived extends Base {}
		expect(isClass(Derived)).toBe(true);
	});

	it('returns true for classes with no space before the opening brace', () => {
		const Foo = class{};
		expect(isClass(Foo)).toBe(true);
	});

	it('returns false for regular functions', () => {
		function foo() {}
		const bar = function () {};
		expect(isClass(foo)).toBe(false);
		expect(isClass(bar)).toBe(false);
	});

	it('returns false for arrow functions', () => {
		const foo = () => {};
		expect(isClass(foo)).toBe(false);
	});

	it('returns false for async and generator functions', () => {
		async function asyncFunction() {}
		function* generatorFunction() {}
		async function* asyncGeneratorFunction() {}
		expect(isClass(asyncFunction)).toBe(false);
		expect(isClass(generatorFunction)).toBe(false);
		expect(isClass(asyncGeneratorFunction)).toBe(false);
	});

	it('returns false for built-in and bound functions', () => {
		class Foo {}
		const boundClass = Foo.bind(null);
		expect(isClass(Math.max)).toBe(false);
		expect(isClass(boundClass)).toBe(false);
		expect(isClass(Function)).toBe(false);
	});

	it('returns false for non-function values', () => {
		expect(isClass(null)).toBe(false);
		expect(isClass(undefined)).toBe(false);
		expect(isClass({})).toBe(false);
		expect(isClass([])).toBe(false);
		expect(isClass('class Foo {}')).toBe(false);
		expect(isClass(123)).toBe(false);
		expect(isClass(true)).toBe(false);
		expect(isClass(Symbol('x'))).toBe(false);
		expect(isClass(BigInt(1))).toBe(false);
	});

	it('does not call toString on non-functions', () => {
		const value = {
			toString() {
				throw new Error('should not be called');
			},
		};
		expect(isClass(value)).toBe(false);
	});

	it('propagates errors from a function toString', () => {
		const value = function () {};
		value.toString = () => {
			throw new Error('boom');
		};
		expect(() => isClass(value)).toThrow('boom');
	});
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- model: `deepseek-v4p1-flash-1214-ultrafast`
- tokens: 17645
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 31305 ms
- version: 0.1.0
