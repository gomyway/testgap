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
