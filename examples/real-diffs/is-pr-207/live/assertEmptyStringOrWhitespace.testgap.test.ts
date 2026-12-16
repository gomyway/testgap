import {describe, it, expect} from 'vitest';
import {assertEmptyStringOrWhitespace} from '../source/index.js';

describe('assertEmptyStringOrWhitespace', () => {
	it('does not throw for an empty string', () => {
		expect(() => assertEmptyStringOrWhitespace('')).not.toThrow();
	});

	it('does not throw for whitespace-only strings', () => {
		const whitespaceStrings = [
			' ',
			'   ',
			'\t',
			'\n',
			'\r\n',
			' \t\n\r ',
			'\u00A0',
			'\u2003',
		];

		for (const value of whitespaceStrings) {
			expect(() => assertEmptyStringOrWhitespace(value)).not.toThrow();
		}
	});

	it('throws a TypeError for non-empty non-whitespace strings', () => {
		const invalidStrings = ['a', ' a', 'a ', '0', 'false', 'null', 'undefined'];

		for (const value of invalidStrings) {
			expect(() => assertEmptyStringOrWhitespace(value)).toThrow(TypeError);
		}
	});

	it('throws a TypeError for non-string values', () => {
		const invalidValues: unknown[] = [
			0,
			1,
			Number.NaN,
			true,
			false,
			null,
			undefined,
			[],
			{},
			Symbol('value'),
			() => {},
			new Date(),
			/whitespace/,
		];

		for (const value of invalidValues) {
			expect(() => assertEmptyStringOrWhitespace(value)).toThrow(TypeError);
		}
	});

	it('uses the default error message for invalid strings', () => {
		expect(() => assertEmptyStringOrWhitespace('not whitespace')).toThrow(
			'Expected value which is `empty string or whitespace`, received value of type `string`.',
		);
	});

	it('uses the default error message for non-string values', () => {
		expect(() => assertEmptyStringOrWhitespace(123)).toThrow(
			'Expected value which is `empty string or whitespace`, received value of type `number`.',
		);
		expect(() => assertEmptyStringOrWhitespace(null)).toThrow(
			'Expected value which is `empty string or whitespace`, received value of type `null`.',
		);
		expect(() => assertEmptyStringOrWhitespace(undefined)).toThrow(
			'Expected value which is `empty string or whitespace`, received value of type `undefined`.',
		);
		expect(() => assertEmptyStringOrWhitespace([])).toThrow(
			'Expected value which is `empty string or whitespace`, received value of type `Array`.',
		);
		expect(() => assertEmptyStringOrWhitespace({})).toThrow(
			'Expected value which is `empty string or whitespace`, received value of type `Object`.',
		);
	});

	it('uses a custom error message when provided', () => {
		expect(() => assertEmptyStringOrWhitespace('not whitespace', 'Custom message')).toThrow(
			new TypeError('Custom message'),
		);
		expect(() => assertEmptyStringOrWhitespace(123, 'Custom message')).toThrow(
			new TypeError('Custom message'),
		);
	});
});
