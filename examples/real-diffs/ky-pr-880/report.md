<!-- testgap -->

### TestGap

1 generated, 31 pass on head, 1 verified, 0 dropped, 1 repair attempted, 1 repaired

<details>
<summary><code>source/utils/merge.ts#deepMergeInternal</code> — kept <code>.testgap/deepMergeInternal.testgap.test.ts</code></summary>

Caught 6 of 6 mutants:

- `source/utils/merge.ts#deepMergeInternal#m1` (flip === to !==) at source/utils/merge.ts:227
- `source/utils/merge.ts#deepMergeInternal#m2` (flip === to !==) at source/utils/merge.ts:228
- `source/utils/merge.ts#deepMergeInternal#m3` (change 0 to 1) at source/utils/merge.ts:229
- `source/utils/merge.ts#deepMergeInternal#m4` (flip === to !==) at source/utils/merge.ts:239
- `source/utils/merge.ts#deepMergeInternal#m5` (flip !== to ===) at source/utils/merge.ts:240
- `source/utils/merge.ts#deepMergeInternal#m6` (flip !== to ===) at source/utils/merge.ts:240

```ts
import {describe, expect, it} from 'vitest';
import {deepMerge, replaceOption} from '../source/utils/merge.js';

describe('deepMerge (deepMergeInternal at root)', () => {
	it('merges plain objects deeply', () => {
		const result = deepMerge<any>({a: {b: 1}}, {a: {c: 2}});
		expect(result).toEqual({a: {b: 1, c: 2}});
	});

	it('concatenates arrays', () => {
		const result = deepMerge<any>([1, 2], [3]);
		expect(result).toEqual([1, 2, 3]);
	});

	it('returns an empty object for no sources', () => {
		expect(deepMerge<any>()).toEqual({});
	});

	it('skips undefined sources', () => {
		expect(deepMerge<any>(undefined, {a: 1}, undefined)).toEqual({a: 1});
	});

	it('overwrites primitives', () => {
		const result = deepMerge<any>({a: 1}, {a: 2});
		expect(result).toEqual({a: 2});
	});

	it('shallow merges context and creates a new object', () => {
		const first = {context: {a: 1, b: 2}};
		const result = deepMerge<any>(first, {context: {b: 3}});
		expect(result.context).toEqual({a: 1, b: 3});
		expect(result.context).not.toBe(first.context);
	});

	it('resets context to empty object when undefined or null', () => {
		expect(deepMerge<any>({context: {a: 1}}, {context: undefined}).context).toEqual({});
		expect(deepMerge<any>({context: {a: 1}}, {context: null}).context).toEqual({});
	});

	it('replaces context with replaceOption', () => {
		const result = deepMerge<any>({context: {a: 1}}, {context: replaceOption({b: 2})});
		expect(result.context).toEqual({b: 2});
	});

	it('throws when context is not an object', () => {
		expect(() => deepMerge<any>({context: 'nope'})).toThrow(TypeError);
		expect(() => deepMerge<any>({context: [1]})).toThrow(TypeError);
	});

	it('keeps first searchParams value as-is', () => {
		const result = deepMerge<any>({searchParams: 'a=1'});
		expect(result.searchParams).toBe('a=1');
	});

	it('merges subsequent searchParams into URLSearchParams', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: {b: '2'}});
		expect(result.searchParams).toBeInstanceOf(URLSearchParams);
		expect(result.searchParams.get('a')).toBe('1');
		expect(result.searchParams.get('b')).toBe('2');
	});

	it('removes searchParams when set to undefined or null', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: undefined});
		expect('searchParams' in result).toBe(false);
	});

	it('replaces searchParams with replaceOption', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: replaceOption({b: '2'})});
		expect(result.searchParams).toEqual({b: '2'});
	});

	it('deletes searchParams entries with undefined values', () => {
		const result = deepMerge<any>({searchParams: {a: '1', b: '2'}}, {searchParams: {a: undefined}});
		expect(result.searchParams.get('a')).toBe(null);
		expect(result.searchParams.get('b')).toBe('2');
	});

	it('expands numeric retry shorthand when extended with an object at root', () => {
		const result = deepMerge<any>({retry: 3}, {retry: {methods: ['get']}});
		expect(result.retry).toEqual({limit: 3, methods: ['get']});
	});

	it('does not expand nested retry keys (non-root merge)', () => {
		const result = deepMerge<any>({json: {retry: 3}}, {json: {retry: {a: 1}}});
		expect(result.json.retry).toEqual({a: 1});
	});

	it('keeps a single signal as-is', () => {
		const controller = new AbortController();
		const result = deepMerge<any>({signal: controller.signal});
		expect(result.signal).toBe(controller.signal);
	});

	it('combines multiple signals', () => {
		const c1 = new AbortController();
		const c2 = new AbortController();
		const result = deepMerge<any>({signal: c1.signal}, {signal: c2.signal});
		expect(result.signal.aborted).toBe(false);
		c1.abort();
		expect(result.signal.aborted).toBe(true);
	});

	it('clears previous signals when signal is undefined', () => {
		const c1 = new AbortController();
		const c2 = new AbortController();
		const result = deepMerge<any>({signal: c1.signal}, {signal: undefined}, {signal: c2.signal});
		expect(result.signal).toBe(c2.signal);
	});

	it('clears previous signals with replaceOption', () => {
		const c1 = new AbortController();
		const c2 = new AbortController();
		const result = deepMerge<any>({signal: c1.signal}, {signal: replaceOption(c2.signal)});
		expect(result.signal).toBe(c2.signal);
	});

	it('does not treat nested signal specially (non-root merge)', () => {
		const controller = new AbortController();
		const result = deepMerge<any>({nested: {signal: controller.signal}}, {nested: {a: 1}});
		expect(result.nested.signal).toBe(controller.signal);
	});

	it('merges hooks across sources', () => {
		const hook1 = () => {};
		const hook2 = () => {};
		const result = deepMerge<any>({hooks: {beforeRequest: [hook1]}}, {hooks: {beforeRequest: [hook2]}});
		expect(result.hooks.beforeRequest).toEqual([hook1, hook2]);
		expect(result.hooks.afterResponse).toEqual([]);
	});

	it('replaces hooks with replaceOption', () => {
		const hook1 = () => {};
		const hook2 = () => {};
		const result = deepMerge<any>({hooks: {beforeRequest: [hook1]}}, {hooks: replaceOption({beforeRequest: [hook2]})});
		expect(result.hooks.beforeRequest).toEqual([hook2]);
	});

	it('sets hook arrays to empty when explicitly undefined', () => {
		const hook1 = () => {};
		const result = deepMerge<any>({hooks: {beforeRequest: [hook1]}}, {hooks: {beforeRequest: undefined}});
		expect(result.hooks.beforeRequest).toEqual([]);
	});

	it('merges headers across sources', () => {
		const result = deepMerge<any>({headers: {a: '1'}}, {headers: {b: '2'}});
		expect(result.headers).toEqual({a: '1', b: '2'});
	});

	it('deletes headers with undefined values', () => {
		const result = deepMerge<any>({headers: {a: '1', b: '2'}}, {headers: {a: undefined}});
		expect(result.headers).toEqual({b: '2'});
	});

	it('replaces headers with replaceOption', () => {
		const result = deepMerge<any>({headers: {a: '1'}}, {headers: replaceOption({b: '2'})});
		expect(result.headers).toEqual({b: '2'});
	});

	it('merges Headers instances', () => {
		const result = deepMerge<any>({headers: new Headers({a: '1'})}, {headers: new Headers({b: '2'})});
		expect(result.headers.get('a')).toBe('1');
		expect(result.headers.get('b')).toBe('2');
	});

	it('replaces nested objects with replaceOption', () => {
		const result = deepMerge<any>({a: {b: 1}}, {a: replaceOption({c: 2})});
		expect(result.a).toEqual({c: 2});
	});

	it('does not deep-merge non-root values that are not present', () => {
		const nested = {b: 1};
		const result = deepMerge<any>({a: nested});
		expect(result.a).toBe(nested);
	});

	it('merges array sources after object sources by converting to array', () => {
		const result = deepMerge<any>({a: 1}, [1, 2]);
		expect(result).toEqual([1, 2]);
	});
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- Model reported by the provider: `glm-5p3`
- tokens: 19340
- repair attempts: 1
- repaired: 1
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 68586 ms
- version: 0.1.0

## Recorded run

- run date: 2026-12-16 (run-log time `2026-12-16T19:30:27.954Z`)
- provider-reported model: `glm-5p3` (as `run-log.jsonl` prints it)
- run log: [`run-log.jsonl`](run-log.jsonl)
