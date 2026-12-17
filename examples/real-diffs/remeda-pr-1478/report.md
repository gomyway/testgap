<!-- testgap -->

### TestGap

2 generated, 18 pass on head, 2 verified, 0 dropped, 1 repair attempted, 1 repair pass, 1 repaired

<details>
<summary><code>src/dropLast.ts#dropLastImplementation</code> — kept <code>.testgap/dropLastImplementation.testgap.test.ts</code></summary>

Caught 3 of 3 mutants:

- `src/dropLast.ts#dropLastImplementation#m1` (flip > to <) at src/dropLast.ts:58
- `src/dropLast.ts#dropLastImplementation#m2` (change 0 to 1) at src/dropLast.ts:58
- `src/dropLast.ts#dropLastImplementation#m3` (change 0 to 1) at src/dropLast.ts:60

```ts
import { describe, expect, it } from "vitest";
import { dropLast } from "../src/dropLast.js";

describe("dropLast", () => {
  it("drops the last n items", () => {
    expect(dropLast([1, 2, 3, 4, 5], 2)).toStrictEqual([1, 2, 3]);
  });

  it("drops all items when n equals the length", () => {
    expect(dropLast([1, 2, 3], 3)).toStrictEqual([]);
  });

  it("drops everything when n exceeds the length", () => {
    expect(dropLast([1, 2, 3], 10)).toStrictEqual([]);
  });

  it("rounds fractional n up", () => {
    expect(dropLast([1, 2, 3, 4, 5], 1.5)).toStrictEqual([1, 2, 3]);
    expect(dropLast([1, 2, 3, 4, 5], 0.1)).toStrictEqual([1, 2, 3, 4]);
  });

  it("returns a clone when n is 0", () => {
    const input = [1, 2, 3];
    const result = dropLast(input, 0);
    expect(result).toStrictEqual([1, 2, 3]);
    expect(result).not.toBe(input);
  });

  it("returns a clone when n is negative", () => {
    const input = [1, 2, 3];
    const result = dropLast(input, -2);
    expect(result).toStrictEqual([1, 2, 3]);
    expect(result).not.toBe(input);
  });

  it("returns a clone when n is NaN", () => {
    const input = [1, 2, 3];
    const result = dropLast(input, Number.NaN);
    expect(result).toStrictEqual([1, 2, 3]);
    expect(result).not.toBe(input);
  });

  it("works on readonly arrays and empty arrays", () => {
    const input: readonly number[] = [1, 2];
    expect(dropLast(input, 1)).toStrictEqual([1]);
    expect(dropLast([], 3)).toStrictEqual([]);
    expect(dropLast([], 0)).toStrictEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [1, 2, 3, 4];
    dropLast(input, 2);
    expect(input).toStrictEqual([1, 2, 3, 4]);
  });

  it("supports data-last invocation", () => {
    expect(dropLast(2)([1, 2, 3, 4, 5])).toStrictEqual([1, 2, 3]);
    expect(dropLast(0)([1, 2, 3])).toStrictEqual([1, 2, 3]);
  });
});
```

</details>

<details>
<summary><code>src/internal/purryOrderRules.ts#orderRuleComparer</code> — kept <code>.testgap/orderRuleComparer.testgap.test.ts</code></summary>

Caught 6 of 6 mutants:

- `src/internal/purryOrderRules.ts#orderRuleComparer#m1` (flip === to !==) at src/internal/purryOrderRules.ts:127
- `src/internal/purryOrderRules.ts#orderRuleComparer#m2` (change 0 to 1) at src/internal/purryOrderRules.ts:127
- `src/internal/purryOrderRules.ts#orderRuleComparer#m3` (flip === to !==) at src/internal/purryOrderRules.ts:129
- `src/internal/purryOrderRules.ts#orderRuleComparer#m4` (change 1 to 2) at src/internal/purryOrderRules.ts:129
- `src/internal/purryOrderRules.ts#orderRuleComparer#m5` (flip === to !==) at src/internal/purryOrderRules.ts:133
- `src/internal/purryOrderRules.ts#orderRuleComparer#m6` (return undefined instead of the expression) at src/internal/purryOrderRules.ts:137

```ts
import { describe, expect, it } from "vitest";
import { orderRuleComparer } from "../src/internal/purryOrderRules.js";

describe("orderRuleComparer", () => {
  it("orders ascending with a simple projection", () => {
    const compare = orderRuleComparer<{ value: number }>(
      (item: { value: number }) => item.value,
    );

    expect(compare({ value: 1 }, { value: 2 })).toBe(-1);
    expect(compare({ value: 2 }, { value: 1 })).toBe(1);
    expect(compare({ value: 1 }, { value: 1 })).toBe(0);
  });

  it("orders ascending with an explicit asc tuple rule", () => {
    const compare = orderRuleComparer<{ value: number }>([
      (item: { value: number }) => item.value,
      "asc",
    ] as const);

    expect(compare({ value: 1 }, { value: 2 })).toBe(-1);
    expect(compare({ value: 2 }, { value: 1 })).toBe(1);
    expect(compare({ value: 1 }, { value: 1 })).toBe(0);
  });

  it("orders descending with a desc tuple rule", () => {
    const compare = orderRuleComparer<{ value: number }>([
      (item: { value: number }) => item.value,
      "desc",
    ] as const);

    expect(compare({ value: 1 }, { value: 2 })).toBe(1);
    expect(compare({ value: 2 }, { value: 1 })).toBe(-1);
    expect(compare({ value: 1 }, { value: 1 })).toBe(0);
  });

  it("uses secondary and further rules to break ties", () => {
    type Row = { a: number; b: number; c: number };
    const compare = orderRuleComparer<Row>(
      (row: Row) => row.a,
      [(row: Row) => row.b, "desc"] as const,
      (row: Row) => row.c,
    );

    expect(compare({ a: 1, b: 2, c: 3 }, { a: 2, b: 1, c: 0 })).toBe(-1);
    expect(compare({ a: 1, b: 2, c: 3 }, { a: 1, b: 1, c: 0 })).toBe(-1);
    expect(compare({ a: 1, b: 2, c: 3 }, { a: 1, b: 2, c: 1 })).toBe(1);
    expect(compare({ a: 1, b: 2, c: 3 }, { a: 1, b: 2, c: 3 })).toBe(0);
  });

  it("returns 0 when all compared values are equal and there is no next rule", () => {
    const compare = orderRuleComparer<{ value: string }>(
      (item: { value: string }) => item.value,
    );

    expect(compare({ value: "same" }, { value: "same" })).toBe(0);
  });

  it("supports projections returning strings", () => {
    const compare = orderRuleComparer<{ name: string }>(
      (item: { name: string }) => item.name,
    );

    expect(compare({ name: "alpha" }, { name: "beta" })).toBe(-1);
    expect(compare({ name: "beta" }, { name: "alpha" })).toBe(1);
  });

  it("calls the projection for both compared items", () => {
    const seen: number[] = [];
    const compare = orderRuleComparer<number>((value: number) => {
      seen.push(value);
      return value;
    });

    expect(compare(1, 2)).toBe(-1);
    expect(seen).toEqual([1, 2]);
  });

  it("throws when an invalid direction is supplied at runtime", () => {
    const invalidRule = [
      (value: number) => value,
      "sideways",
    ] as unknown as readonly [(value: number) => number, "asc"];
    const compare = orderRuleComparer<number>(invalidRule);

    expect(() => compare(1, 2)).toThrow(TypeError);
  });
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- Model reported by the provider: `glm-5p3`, `deepseek-v4p1-flash-1214-ultrafast`
- tokens: 18832
- repair attempts: 1
- repair passes: 1
- repaired: 1
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 105678 ms
- version: 0.1.0

## Recorded run

- run date: 2026-12-17 (run-log time `2026-12-17T05:52:59.615Z`)
- attempts (provider-reported model, finish_reason, tokens):
  - attempt 1: `glm-5p3`, `stop`, 1983 tokens
  - attempt 2: `deepseek-v4p1-flash-1214-ultrafast`, `stop`, 3040 tokens
  - attempt 3: `deepseek-v4p1-flash-1214-ultrafast`, `length`, 6494 tokens
  - attempt 4: `deepseek-v4p1-flash-1214-ultrafast`, `stop`, 7315 tokens
- retry_count: 1 (as `run-log.jsonl` prints it)
- run log: [`run-log.jsonl`](run-log.jsonl)
