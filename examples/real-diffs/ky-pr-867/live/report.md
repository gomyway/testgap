<!-- testgap -->

### TestGap

1 generated, 23 pass on head, 1 verified, 0 dropped, 1 repair attempted, 1 repaired

<details>
<summary><code>source/utils/merge.ts#deepMerge</code> — kept <code>.testgap/deepMerge.testgap.test.ts</code></summary>

Caught 1 of 1 mutants:

- `source/utils/merge.ts#deepMerge#m1` (flip true to false) at source/utils/merge.ts:324

```ts
import {describe, expect, it} from 'vitest';
import {deepMerge, replaceOption} from '../source/utils/merge.js';

describe('deepMerge', () => {
	it('merges plain objects deeply', () => {
		const result = deepMerge<any>({a: {b: 1, c: 2}}, {a: {c: 3, d: 4}});
		expect(result).toEqual({a: {b: 1, c: 3, d: 4}});
	});

	it('returns an empty object when no sources are given', () => {
		expect(deepMerge()).toEqual({});
	});

	it('skips undefined sources', () => {
		expect(deepMerge<any>(undefined, {a: 1}, undefined)).toEqual({a: 1});
	});

	it('concatenates arrays', () => {
		const result = deepMerge<any>({list: [1, 2]}, {list: [3]});
		expect(result).toEqual({list: [1, 2, 3]});
	});

	it('does not mutate the input sources', () => {
		const source1 = {a: {b: 1}};
		const source2 = {a: {c: 2}};
		deepMerge<any>(source1, source2);
		expect(source1).toEqual({a: {b: 1}});
		expect(source2).toEqual({a: {c: 2}});
	});

	it('overwrites primitives with later sources', () => {
		expect(deepMerge<any>({a: 1}, {a: 2})).toEqual({a: 2});
	});

	it('merges hooks by appending arrays', () => {
		const hook1 = () => {};
		const hook2 = () => {};
		const result: any = deepMerge<any>({hooks: {beforeRequest: [hook1]}}, {hooks: {beforeRequest: [hook2]}});
		expect(result.hooks.beforeRequest).toEqual([hook1, hook2]);
		expect(result.hooks.afterResponse).toEqual([]);
	});

	it('replaces hooks when wrapped in replaceOption', () => {
		const hook1 = () => {};
		const hook2 = () => {};
		const result: any = deepMerge<any>({hooks: {beforeRequest: [hook1]}}, {hooks: replaceOption({beforeRequest: [hook2]})});
		expect(result.hooks.beforeRequest).toEqual([hook2]);
	});

	it('merges plain-object headers', () => {
		const result: any = deepMerge<any>({headers: {a: '1', b: '1'}}, {headers: {b: '2'}});
		expect(result.headers).toEqual({a: '1', b: '2'});
	});

	it('removes headers set to undefined', () => {
		const result: any = deepMerge<any>({headers: {a: '1', b: '1'}}, {headers: {b: undefined}});
		expect(result.headers).toEqual({a: '1'});
	});

	it('replaces headers when wrapped in replaceOption', () => {
		const result: any = deepMerge<any>({headers: {a: '1'}}, {headers: replaceOption({b: '2'})});
		expect(result.headers).toEqual({b: '2'});
	});

	it('merges Headers instances', () => {
		const result: any = deepMerge<any>({headers: new Headers({a: '1'})}, {headers: new Headers({b: '2'})});
		expect(result.headers.get('a')).toBe('1');
		expect(result.headers.get('b')).toBe('2');
	});

	it('merges searchParams objects into URLSearchParams', () => {
		const result: any = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: {b: '2'}});
		expect(result.searchParams).toBeInstanceOf(URLSearchParams);
		expect(result.searchParams.get('a')).toBe('1');
		expect(result.searchParams.get('b')).toBe('2');
	});

	it('removes searchParams set to undefined', () => {
		const result: any = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: undefined});
		expect('searchParams' in result).toBe(false);
	});

	it('replaces searchParams when wrapped in replaceOption', () => {
		const result: any = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: replaceOption({b: '2'})});
		expect(result.searchParams).toEqual({b: '2'});
	});

	it('deletes searchParams keys with undefined values', () => {
		const result: any = deepMerge<any>({searchParams: {a: '1', b: '2'}}, {searchParams: {b: undefined}});
		expect(result.searchParams.get('a')).toBe('1');
		expect(result.searchParams.get('b')).toBe(null);
	});

	it('shallow merges context objects', () => {
		const result: any = deepMerge<any>({context: {a: {x: 1}}}, {context: {b: 2}});
		expect(result.context).toEqual({a: {x: 1}, b: 2});
	});

	it('replaces context when wrapped in replaceOption', () => {
		const result: any = deepMerge<any>({context: {a: 1}}, {context: replaceOption({b: 2})});
		expect(result.context).toEqual({b: 2});
	});

	it('throws on non-object context', () => {
		expect(() => deepMerge<any>({context: 'nope'})).toThrow(TypeError);
		expect(() => deepMerge<any>({context: [1]})).toThrow(TypeError);
	});

	it('expands numeric retry shorthand when extended with an object', () => {
		const result: any = deepMerge<any>({retry: 3}, {retry: {methods: ['get']}});
		expect(result.retry).toEqual({limit: 3, methods: ['get']});
	});

	it('keeps a single AbortSignal as-is', () => {
		const controller = new AbortController();
		const result: any = deepMerge<any>({signal: controller.signal});
		expect(result.signal).toBe(controller.signal);
	});

	it('combines multiple AbortSignals', () => {
		const controller1 = new AbortController();
		const controller2 = new AbortController();
		const result: any = deepMerge<any>({signal: controller1.signal}, {signal: controller2.signal});
		expect(result.signal).toBeInstanceOf(AbortSignal);
		expect(result.signal.aborted).toBe(false);
		controller1.abort();
		expect(result.signal.aborted).toBe(true);
	});

	it('deep merges nested objects that are not special keys', () => {
		const result: any = deepMerge<any>({json: {retry: 1}}, {json: {other: 2}});
		expect(result.json).toEqual({retry: 1, other: 2});
	});
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- Model reported by the provider: `glm-5p3`
- tokens: 20736
- repair attempts: 1
- repaired: 1
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 62591 ms
- version: 0.1.0

## Recorded run

- run date: 2026-12-16 (run-log time `2026-12-16T15:46:01.868Z`)
- provider-reported model: `glm-5p3` (as `run-log.jsonl` prints it)
- run log: [`run-log.jsonl`](run-log.jsonl)
