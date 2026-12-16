import {describe, it, expect} from 'vitest';
import {isWhitespaceString} from '../source/index.js';

describe('isWhitespaceString', () => {
	it('returns true for strings containing only whitespace', () => {
		expect(isWhitespaceString(' ')).toBe(true);
		expect(isWhitespaceString('\t')).toBe(true);
		expect(isWhitespaceString('\n')).toBe(true);
		expect(isWhitespaceString('\r')).toBe(true);
		expect(isWhitespaceString('\v')).toBe(true);
		expect(isWhitespaceString('\f')).toBe(true);
		expect(isWhitespaceString(' \t\n\r\v\f')).toBe(true);
	});

	it('returns true for strings containing only Unicode whitespace', () => {
		expect(isWhitespaceString('\u00A0')).toBe(true);
		expect(isWhitespaceString('\u1680')).toBe(true);
		expect(isWhitespaceString('\u2000')).toBe(true);
		expect(isWhitespaceString('\u2003')).toBe(true);
		expect(isWhitespaceString('\u2028')).toBe(true);
		expect(isWhitespaceString('\u2029')).toBe(true);
		expect(isWhitespaceString('\u202F')).toBe(true);
		expect(isWhitespaceString('\u205F')).toBe(true);
		expect(isWhitespaceString('\u3000')).toBe(true);
		expect(isWhitespaceString('\uFEFF')).toBe(true);
	});

	it('returns false for empty and non-whitespace strings', () => {
		expect(isWhitespaceString('')).toBe(false);
		expect(isWhitespaceString('a')).toBe(false);
		expect(isWhitespaceString('0')).toBe(false);
		expect(isWhitespaceString('abc')).toBe(false);
		expect(isWhitespaceString('!')).toBe(false);
		expect(isWhitespaceString('_')).toBe(false);
	});

	it('returns false for strings that contain non-whitespace characters', () => {
		expect(isWhitespaceString(' a')).toBe(false);
		expect(isWhitespaceString('a ')).toBe(false);
		expect(isWhitespaceString(' a ')).toBe(false);
		expect(isWhitespaceString('a b')).toBe(false);
		expect(isWhitespaceString(' \t\n a')).toBe(false);
		expect(isWhitespaceString('a\t\n ')).toBe(false);
		expect(isWhitespaceString('\u200B')).toBe(false);
	});

	it('returns false for non-string values', () => {
		expect(isWhitespaceString(null)).toBe(false);
		expect(isWhitespaceString(undefined)).toBe(false);
		expect(isWhitespaceString(0)).toBe(false);
		expect(isWhitespaceString(1)).toBe(false);
		expect(isWhitespaceString(Number.NaN)).toBe(false);
		expect(isWhitespaceString(Number.POSITIVE_INFINITY)).toBe(false);
		expect(isWhitespaceString(true)).toBe(false);
		expect(isWhitespaceString(false)).toBe(false);
		expect(isWhitespaceString({})).toBe(false);
		expect(isWhitespaceString([])).toBe(false);
		expect(isWhitespaceString([' '])).toBe(false);
		expect(isWhitespaceString(Symbol(' '))).toBe(false);
		expect(isWhitespaceString(() => ' ')).toBe(false);
		expect(isWhitespaceString(/ /)).toBe(false);
		expect(isWhitespaceString(new Date())).toBe(false);
	});

	it('does not coerce objects to strings', () => {
		expect(isWhitespaceString(new String(' '))).toBe(false);
		expect(isWhitespaceString({toString: () => ' '})).toBe(false);
		expect(isWhitespaceString(Object.create(null))).toBe(false);
	});
});
