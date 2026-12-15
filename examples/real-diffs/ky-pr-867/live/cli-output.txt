<!-- testgap -->

### TestGap

1 generated, 29 pass on head, 1 verified, 0 dropped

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
		expect(deepMerge<any>()).toEqual({});
	});

	it('ignores undefined sources', () => {
		expect(deepMerge<any>({a: 1}, undefined, {b: 2})).toEqual({a: 1, b: 2});
	});

	it('concatenates arrays', () => {
		const result = deepMerge<any>({list: [1, 2]}, {list: [3]});
		expect(result.list).toEqual([1, 2, 3]);
	});

	it('overwrites primitives', () => {
		const result = deepMerge<any>({a: 1}, {a: 2});
		expect(result.a).toBe(2);
	});

	it('merges headers', () => {
		const result = deepMerge<any>({headers: {'x-a': '1'}}, {headers: {'x-b': '2'}});
		expect(result.headers).toEqual({'x-a': '1', 'x-b': '2'});
	});

	it('replaces headers when marked with replaceOption', () => {
		const result = deepMerge<any>({headers: {'x-a': '1'}}, {headers: replaceOption({'x-b': '2'})});
		expect(result.headers).toEqual({'x-b': '2'});
	});

	it('merges hooks by appending arrays', () => {
		const h1 = () => {};
		const h2 = () => {};
		const result = deepMerge<any>({hooks: {beforeRequest: [h1]}}, {hooks: {beforeRequest: [h2]}});
		expect(result.hooks.beforeRequest).toEqual([h1, h2]);
		expect(result.hooks.init).toEqual([]);
	});

	it('replaces hooks when marked with replaceOption', () => {
		const h1 = () => {};
		const h2 = () => {};
		const result = deepMerge<any>({hooks: {beforeRequest: [h1]}}, {hooks: replaceOption({beforeRequest: [h2]})});
		expect(result.hooks.beforeRequest).toEqual([h2]);
	});

	it('treats an explicitly undefined hook as an empty array', () => {
		const h1 = () => {};
		const result = deepMerge<any>({hooks: {beforeRequest: [h1]}}, {hooks: {beforeRequest: undefined}});
		expect(result.hooks.beforeRequest).toEqual([]);
	});

	it('shallow merges context objects', () => {
		const result = deepMerge<any>({context: {a: {x: 1}, b: 1}}, {context: {a: {y: 2}}});
		expect(result.context).toEqual({a: {y: 2}, b: 1});
	});

	it('replaces context when marked with replaceOption', () => {
		const result = deepMerge<any>({context: {a: 1}}, {context: replaceOption({b: 2})});
		expect(result.context).toEqual({b: 2});
	});

	it('throws when context is not an object', () => {
		expect(() => deepMerge<any>({context: 'nope'})).toThrow(TypeError);
		expect(() => deepMerge<any>({context: [1]})).toThrow(TypeError);
	});

	it('normalizes context undefined/null to an empty object', () => {
		const result = deepMerge<any>({context: {a: 1}}, {context: undefined});
		expect(result.context).toEqual({});
	});

	it('merges searchParams from objects into URLSearchParams', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: {b: '2'}});
		expect(result.searchParams).toBeInstanceOf(URLSearchParams);
		expect(result.searchParams.get('a')).toBe('1');
		expect(result.searchParams.get('b')).toBe('2');
	});

	it('preserves string searchParams from a single source', () => {
		const result = deepMerge<any>({searchParams: 'a=1&b=2'});
		expect(result.searchParams).toBe('a=1&b=2');
	});

	it('appends duplicate keys when merging searchParams', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: {a: '2'}});
		expect(result.searchParams.getAll('a')).toEqual(['1', '2']);
	});

	it('removes searchParams when set to undefined', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: undefined});
		expect('searchParams' in result).toBe(false);
	});

	it('replaces searchParams when marked with replaceOption', () => {
		const result = deepMerge<any>({searchParams: {a: '1'}}, {searchParams: replaceOption({b: '2'})});
		expect(result.searchParams).toEqual({b: '2'});
	});

	it('deletes searchParams keys with undefined values', () => {
		const result = deepMerge<any>({searchParams: {a: '1', b: '2'}}, {searchParams: {a: undefined}});
		expect(result.searchParams.get('a')).toBe(null);
		expect(result.searchParams.get('b')).toBe('2');
	});

	it('does not resurrect deleted params in later merges', () => {
		const result = deepMerge<any>(
			{searchParams: {a: '1', b: '2'}},
			{searchParams: {a: undefined}},
			{searchParams: new URLSearchParams('c=3')},
		);
		expect(result.searchParams.get('a')).toBe(null);
		expect(result.searchParams.get('b')).toBe('2');
		expect(result.searchParams.get('c')).toBe('3');
	});

	it('accepts array-form searchParams when merging', () => {
		const result = deepMerge<any>({searchParams: [['a', '1']]}, {searchParams: [['b', '2']]});
		expect(result.searchParams).toBeInstanceOf(URLSearchParams);
		expect(result.searchParams.get('a')).toBe('1');
		expect(result.searchParams.get('b')).toBe('2');
	});

	it('throws on malformed array searchParams', () => {
		expect(() => deepMerge<any>({searchParams: {a: '1'}}, {searchParams: [['a']]})).toThrow(TypeError);
		expect(() => deepMerge<any>({searchParams: {a: '1'}}, {searchParams: ['a=1']})).toThrow(TypeError);
	});

	it('keeps a single AbortSignal as-is', () => {
		const controller = new AbortController();
		const result = deepMerge<any>({signal: controller.signal});
		expect(result.signal).toBe(controller.signal);
	});

	it('combines multiple AbortSignals', () => {
		const c1 = new AbortController();
		const c2 = new AbortController();
		const result = deepMerge<any>({signal: c1.signal}, {signal: c2.signal});
		expect(result.signal).toBeInstanceOf(AbortSignal);
		expect(result.signal.aborted).toBe(false);
		c2.abort();
		expect(result.signal.aborted).toBe(true);
	});

	it('expands numeric retry shorthand when extended with an object', () => {
		const result = deepMerge<any>({retry: 3}, {retry: {methods: ['get']}});
		expect(result.retry).toEqual({limit: 3, methods: ['get']});
	});

	it('does not expand nested retry keys outside the root level', () => {
		const result = deepMerge<any>({json: {retry: 3}}, {json: {retry: {limit: 5}}});
		expect(result.json.retry).toEqual({limit: 5});
	});

	it('replaces nested objects marked with replaceOption', () => {
		const result = deepMerge<any>({a: {b: 1, c: 2}}, {a: replaceOption({d: 3})});
		expect(result.a).toEqual({d: 3});
	});

	it('does not mutate the input sources', () => {
		const source1 = {a: {b: 1}};
		const source2 = {a: {c: 2}};
		deepMerge<any>(source1, source2);
		expect(source1).toEqual({a: {b: 1}});
		expect(source2).toEqual({a: {c: 2}});
	});
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- model: `glm-5p3`, `deepseek-v4p1-flash-1214-ultrafast`
- tokens: 19245
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 53084 ms
- version: 0.1.0
