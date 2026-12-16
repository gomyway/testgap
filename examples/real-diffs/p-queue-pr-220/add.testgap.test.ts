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
