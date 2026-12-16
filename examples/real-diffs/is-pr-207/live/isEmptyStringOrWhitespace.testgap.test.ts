import {describe, it, expect} from 'vitest';
import {isEmptyStringOrWhitespace} from '../source/index.js';

describe('isEmptyStringOrWhitespace', () => {
	it('returns true for an empty string', () => {
		expect(isEmptyStringOrWhitespace('')).toBe(true);
	});

	it('returns true for whitespace-only strings', () => {
		expect(isEmptyStringOrWhitespace(' ')).toBe(true);
		expect(isEmptyStringOrWhitespace('   ')).toBe(true);
		expect(isEmptyStringOrWhitespace('\t')).toBe(true);
		expect(isEmptyStringOrWhitespace('\n')).toBe(true);
		expect(isEmptyStringOrWhitespace('\r')).toBe(true);
		expect(isEmptyStringOrWhitespace('\r\n\t ')).toBe(true);
		expect(isEmptyStringOrWhitespace('\u00A0')).toBe(true);
		expect(isEmptyStringOrWhitespace('\u2003')).toBe(true);
		expect(isEmptyStringOrWhitespace('\u2028')).toBe(true);
		expect(isEmptyStringOrWhitespace('\u2029')).toBe(true);
		expect(isEmptyStringOrWhitespace('\uFEFF')).toBe(true);
	});

	it('returns false for non-empty strings containing non-whitespace characters', () => {
		expect(isEmptyStringOrWhitespace('a')).toBe(false);
		expect(isEmptyStringOrWhitespace('0')).toBe(false);
		expect(isEmptyStringOrWhitespace('false')).toBe(false);
		expect(isEmptyStringOrWhitespace(' hello')).toBe(false);
		expect(isEmptyStringOrWhitespace('hello ')).toBe(false);
		expect(isEmptyStringOrWhitespace('hello world')).toBe(false);
		expect(isEmptyStringOrWhitespace(' \t\nhello\r ')).toBe(false);
		expect(isEmptyStringOrWhitespace('123')).toBe(false);
		expect(isEmptyStringOrWhitespace('!')).toBe(false);
	});

	it('returns false for non-string values', () => {
		expect(isEmptyStringOrWhitespace(null)).toBe(false);
		expect(isEmptyStringOrWhitespace(undefined)).toBe(false);
		expect(isEmptyStringOrWhitespace(0)).toBe(false);
		expect(isEmptyStringOrWhitespace(1)).toBe(false);
		expect(isEmptyStringOrWhitespace(Number.NaN)).toBe(false);
		expect(isEmptyStringOrWhitespace(true)).toBe(false);
		expect(isEmptyStringOrWhitespace(false)).toBe(false);
		expect(isEmptyStringOrWhitespace({})).toBe(false);
		expect(isEmptyStringOrWhitespace([])).toBe(false);
		expect(isEmptyStringOrWhitespace([' '])).toBe(false);
		expect(isEmptyStringOrWhitespace(new String(' '))).toBe(false);
		expect(isEmptyStringOrWhitespace(Symbol(' '))).toBe(false);
		expect(isEmptyStringOrWhitespace(1n)).toBe(false);
		expect(isEmptyStringOrWhitespace(() => ' ')).toBe(false);
		expect(isEmptyStringOrWhitespace(/ /)).toBe(false);
		expect(isEmptyStringOrWhitespace(new Date())).toBe(false);
	});
});
