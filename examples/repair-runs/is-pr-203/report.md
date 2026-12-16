# Repair run: pull request 203 in sindresorhus/is — PASS

- PR URL: https://github.com/sindresorhus/is/pull/203 (title: Add `.validDate()`)
- Licence: MIT; the change is the is contributors' own work, credit and
  thanks to them
- Base: `0e687a23a888bcfa93876b9f9b9e7f5713386542`; head (squash merge
  commit): `e9418fe1b9800da960c263ba32ab8549fe6b835b`; the base is its
  single parent
- Date: 2026-12-16 (run-log time `2026-12-16T21:01:00.305Z`, as `run-log.jsonl`
  records it)
- Provider-reported model: `glm-5p3` (exactly as `run-log.jsonl` prints it)
- Repair pass: 0 repair attempts, 0 tests turned to passing — both generated
  tests type-checked on the first answer, so no repair was needed
  (`repairAttempts: 0`, `repaired: 0`, per-test `repair_attempts: 0`, in
  `run-log.jsonl`)
- Recorded outcome: 2 functions mapped, 2 tests generated, 10 passing on
  head, mutation score 1, 0 dropped, 28385 tokens (all as `run-log.jsonl`
  records them); 4 of 4 mutants caught and both tests kept

Every number above comes from `run-log.jsonl`, the one-line record of this
run; the rendered report below is the run's own output.

---

<!-- testgap -->

### TestGap

2 generated, 10 pass on head, 2 verified, 0 dropped

<details>
<summary><code>source/index.ts#isValidDate</code> — kept <code>.testgap/isValidDate.testgap.test.ts</code></summary>

Caught 1 of 1 mutants:

- `source/index.ts#isValidDate#m1` (return undefined instead of the expression) at source/index.ts:766

```ts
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
```

</details>

<details>
<summary><code>source/index.ts#assertValidDate</code> — kept <code>.testgap/assertValidDate.testgap.test.ts</code></summary>

Caught 3 of 3 mutants:

- `source/index.ts#assertValidDate#m1` (return early without asserting) at source/index.ts:1663
- `source/index.ts#assertValidDate#m2` (drop the assertion throw condition (never throws)) at source/index.ts:1664
- `source/index.ts#assertValidDate#m3` (negate the assertion throw condition) at source/index.ts:1664

```ts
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
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- Model reported by the provider: `glm-5p3`
- tokens: 28385
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 39419 ms
- version: 0.1.0
