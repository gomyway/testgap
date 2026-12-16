<!-- testgap -->

### TestGap

1 generated, 13 pass on head, 1 verified, 0 dropped

<details>
<summary><code>source/index.ts#PQueue.add</code> — kept <code>.testgap/add.testgap.test.ts</code></summary>

Caught 1 of 1 mutants:

- `source/index.ts#PQueue.add#m1` (return undefined instead of the expression) at source/index.ts:289

```ts
import {describe, it, expect} from 'vitest';
import PQueue from '../source/index.js';

describe('add', () => {
	it('resolves with the task result', async () => {
		const queue = new PQueue();
		expect(await queue.add(async () => 42)).toBe(42);
	});

	it('supports sync tasks', async () => {
		const queue = new PQueue();
		expect(await queue.add(() => 'sync')).toBe('sync');
	});

	it('passes the signal to the task', async () => {
		const queue = new PQueue();
		const controller = new AbortController();
		const result = await queue.add(async ({signal}) => {
			expect(signal).toBe(controller.signal);
			return 'ok';
		}, {signal: controller.signal});
		expect(result).toBe('ok');
	});

	it('rejects when the task throws', async () => {
		const queue = new PQueue();
		await expect(queue.add(async () => {
			throw new Error('boom');
		})).rejects.toThrow('boom');
	});

	it('emits completed and error events', async () => {
		const queue = new PQueue();
		const completed: unknown[] = [];
		const errors: unknown[] = [];
		queue.on('completed', result => completed.push(result));
		queue.on('error', error => errors.push(error));

		await queue.add(async () => 'a');
		await expect(queue.add(async () => {
			throw new Error('fail');
		})).rejects.toThrow('fail');

		expect(completed).toEqual(['a']);
		expect(errors).toHaveLength(1);
	});

	it('emits an add event', async () => {
		const queue = new PQueue({concurrency: 1});
		let added = 0;
		queue.on('add', () => {
			added++;
		});

		const first = queue.add(async () => new Promise(resolve => setTimeout(resolve, 20)));
		const second = queue.add(async () => new Promise(resolve => setTimeout(resolve, 20)));
		await first;
		await second;
		expect(added).toBe(2);
	});

	it('resolves with undefined on timeout when throwOnTimeout is false', async () => {
		const queue = new PQueue({timeout: 20, throwOnTimeout: false});
		const result = await queue.add(() => new Promise(resolve => setTimeout(resolve, 200)));
		expect(result).toBeUndefined();
	});

	it('rejects with a timeout error when throwOnTimeout is true', async () => {
		const queue = new PQueue({timeout: 20, throwOnTimeout: true});
		await expect(queue.add(() => new Promise(resolve => setTimeout(resolve, 200)))).rejects.toThrow();
	});

	it('rejects when the signal is already aborted', async () => {
		const queue = new PQueue();
		const controller = new AbortController();
		controller.abort();
		await expect(queue.add(async () => 'nope', {signal: controller.signal})).rejects.toThrow();
	});

	it('rejects when the signal is aborted while running', async () => {
		const queue = new PQueue();
		const controller = new AbortController();
		const promise = queue.add(async () => new Promise(resolve => setTimeout(resolve, 200)), {signal: controller.signal});
		setTimeout(() => controller.abort(), 10);
		await expect(promise).rejects.toThrow();
	});

	it('respects concurrency limit', async () => {
		const queue = new PQueue({concurrency: 1});
		const order: string[] = [];
		const first = queue.add(async () => {
			await new Promise(resolve => setTimeout(resolve, 30));
			order.push('first');
		});
		const second = queue.add(async () => {
			order.push('second');
		});
		await first;
		await second;
		expect(order).toEqual(['first', 'second']);
	});

	it('does not run tasks when paused', async () => {
		const queue = new PQueue({autoStart: false});
		let ran = false;
		const promise = queue.add(async () => {
			ran = true;
		});
		await new Promise(resolve => setTimeout(resolve, 20));
		expect(ran).toBe(false);
		queue.start();
		await promise;
		expect(ran).toBe(true);
	});

	it('increments pending while running', async () => {
		const queue = new PQueue();
		let pendingDuringRun = -1;
		const promise = queue.add(async () => {
			pendingDuringRun = queue.pending;
		});
		await promise;
		expect(pendingDuringRun).toBe(1);
		expect(queue.pending).toBe(0);
	});
});
```

</details>

## Dropped tests

Nothing was dropped.


## Run details

- Model reported by the provider: `glm-5p3`
- tokens: 5519
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 35050 ms
- version: 0.1.0

## Recorded run

- run date: 2026-12-16 (run-log time `2026-12-16T19:21:46.954Z`)
- provider-reported model: `glm-5p3` (as `run-log.jsonl` prints it)
- run log: [`run-log.jsonl`](run-log.jsonl)
