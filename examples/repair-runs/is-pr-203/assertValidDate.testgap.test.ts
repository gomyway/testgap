import {describe, it, expect} from 'vitest';
import {assertValidDate} from '../source/index.js';

describe('assertValidDate', () => {
	it('passes for a valid Date', () => {
		expect(() => assertValidDate(new Date('2020-01-01T00:00:00Z'))).not.toThrow();
	});

	it('passes for the current Date', () => {
		expect(() => assertValidDate(new Date())).not.toThrow();
	});

	it('throws for an invalid Date', () => {
		expect(() => assertValidDate(new Date('not a date'))).toThrow(TypeError);
		expect(() => assertValidDate(new Date(Number.NaN))).toThrow(TypeError);
	});

	it('throws with a descriptive message for an invalid Date', () => {
		expect(() => assertValidDate(new Date(Number.NaN))).toThrow('Expected value which is `valid Date`, received value of type `Date`.');
	});

	it('throws for non-Date values', () => {
		expect(() => assertValidDate(undefined)).toThrow(TypeError);
		expect(() => assertValidDate(null)).toThrow(TypeError);
		expect(() => assertValidDate(123)).toThrow(TypeError);
		expect(() => assertValidDate('2020-01-01')).toThrow(TypeError);
		expect(() => assertValidDate({})).toThrow(TypeError);
		expect(() => assertValidDate(Number.NaN)).toThrow(TypeError);
	});

	it('throws with a descriptive message for a non-Date value', () => {
		expect(() => assertValidDate(123)).toThrow('Expected value which is `valid Date`, received value of type `number`.');
		expect(() => assertValidDate('x')).toThrow('Expected value which is `valid Date`, received value of type `string`.');
	});
});
