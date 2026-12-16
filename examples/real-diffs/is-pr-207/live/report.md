<!-- testgap -->

### TestGap

3 generated, 17 pass on head, 2 verified, 1 dropped

<details>
<summary><code>source/index.ts#isEmptyStringOrWhitespace</code> — kept <code>.testgap/isEmptyStringOrWhitespace.testgap.test.ts</code></summary>

Caught 1 of 1 mutants:

- `source/index.ts#isEmptyStringOrWhitespace#m1` (return undefined instead of the expression) at source/index.ts:448

```ts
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
```

</details>

<details>
<summary><code>source/index.ts#isWhitespaceString</code> — kept <code>.testgap/isWhitespaceString.testgap.test.ts</code></summary>

Caught 1 of 1 mutants:

- `source/index.ts#isWhitespaceString#m1` (return undefined instead of the expression) at source/index.ts:790

```ts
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
```

</details>

## Dropped tests

- `.testgap/assertEmptyStringOrWhitespace.testgap.test.ts` (`source/index.ts#assertEmptyStringOrWhitespace`): no mutants could be generated

## Run details

- model: `deepseek-v4p1-flash-1214-ultrafast`
- tokens: 50390
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 28902 ms
- version: 0.1.0
