import {describe, expect, it} from 'vitest';
import {isValidDate} from '../source/index.js';

describe('isValidDate', () => {
	it('returns true for a valid Date', () => {
		expect(isValidDate(new Date())).toBe(true);
		expect(isValidDate(new Date('2020-01-01T00:00:00Z'))).toBe(true);
		expect(isValidDate(new Date(0))).toBe(true);
	});

	it('returns false for an invalid Date', () => {
		expect(isValidDate(new Date(Number.NaN))).toBe(false);
		expect(isValidDate(new Date('not a date'))).toBe(false);
	});

	it('returns false for non-Date values', () => {
		expect(isValidDate(undefined)).toBe(false);
		expect(isValidDate(null)).toBe(false);
		expect(isValidDate(123)).toBe(false);
		expect(isValidDate('2020-01-01')).toBe(false);
		expect(isValidDate({})).toBe(false);
		expect(isValidDate(Number.NaN)).toBe(false);
		expect(isValidDate(true)).toBe(false);
	});

	it('returns false for Date subclass instances that are invalid', () => {
		class MyDate extends Date {}
		expect(isValidDate(new MyDate('2020-01-01'))).toBe(true);
		expect(isValidDate(new MyDate('invalid'))).toBe(false);
	});
});
