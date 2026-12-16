import {describe, it, expect} from 'vitest';
import {Ky} from '../source/core/Ky.js';

const jsonResponse = (body: unknown, init?: ResponseInit) =>
	new Response(JSON.stringify(body), {
		headers: {'content-type': 'application/json'},
		...init,
	});

describe('Ky.create', () => {
	it('performs a request and resolves with the response', async () => {
		const fetch = async (request: Request) => {
			expect(request.method).toBe('GET');
			return new Response('ok');
		};

		const response = await Ky.create('https://example.com', {fetch});
		expect(response).toBeInstanceOf(Response);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('ok');
	});

	it('supports the json shortcut', async () => {
		const fetch = async () => jsonResponse({hello: 'world'});
		const result = await Ky.create('https://example.com', {fetch}).json();
		expect(result).toEqual({hello: 'world'});
	});

	it('supports the text shortcut and sets the accept header', async () => {
		let accept = '';
		const fetch = async (request: Request) => {
			accept = request.headers.get('accept') ?? '';
			return new Response('plain');
		};

		const text = await Ky.create('https://example.com', {fetch}).text();
		expect(text).toBe('plain');
		expect(accept).toBe('text/plain');
	});

	it('sends JSON bodies with a content-type header', async () => {
		let body = '';
		let contentType = '';
		const fetch = async (request: Request) => {
			body = await request.text();
			contentType = request.headers.get('content-type') ?? '';
			return new Response('');
		};

		await Ky.create('https://example.com', {
			fetch,
			method: 'POST',
			json: {a: 1},
		}).text();

		expect(body).toBe('{"a":1}');
		expect(contentType).toBe('application/json');
	});

	it('applies searchParams to the request URL', async () => {
		let url = '';
		const fetch = async (request: Request) => {
			url = request.url;
			return new Response('');
		};

		await Ky.create('https://example.com/foo', {
			fetch,
			searchParams: {a: '1', b: undefined},
		}).text();

		expect(url).toBe('https://example.com/foo?a=1');
	});

	it('runs init hooks on a cloned options object', async () => {
		const originalOptions = {
			fetch: async () => new Response(''),
			hooks: {
				init: [
					(options: any) => {
						options.headers = {...options.headers, 'x-init': 'yes'};
					},
				],
			},
		};

		let header = '';
		const fetch = async (request: Request) => {
			header = request.headers.get('x-init') ?? '';
			return new Response('');
		};

		await Ky.create('https://example.com', {
			...originalOptions,
			fetch,
		} as any).text();

		expect(header).toBe('yes');
		// Original options object untouched by the hook.
		expect((originalOptions as any).headers).toBeUndefined();
	});

	it('runs beforeRequest hooks that can modify the request', async () => {
		let header = '';
		const fetch = async (request: Request) => {
			header = request.headers.get('x-hook') ?? '';
			return new Response('');
		};

		await Ky.create('https://example.com', {
			fetch,
			hooks: {
				beforeRequest: [
					request => {
						request.headers.set('x-hook', 'set');
					},
				],
			},
		}).text();

		expect(header).toBe('set');
	});

	it('runs afterResponse hooks and uses the returned response', async () => {
		const fetch = async () => new Response('original');
		const text = await Ky.create('https://example.com', {
			fetch,
			hooks: {
				afterResponse: [
					async (_request, _options, response) => new Response(`modified:${await response.text()}`),
				],
			},
		}).text();

		expect(text).toBe('modified:original');
	});

	it('throws HTTPError for error responses by default', async () => {
		const fetch = async () => new Response('nope', {status: 404});

		await expect(
			Ky.create('https://example.com', {fetch}),
		).rejects.toThrow(expect.objectContaining({name: 'HTTPError'}));
	});

	it('does not throw for error responses when throwHttpErrors is false', async () => {
		const fetch = async () => new Response('bad', {status: 500});
		const response = await Ky.create('https://example.com', {
			fetch,
			throwHttpErrors: false,
		});

		expect(response.status).toBe(500);
		expect(await response.text()).toBe('bad');
	});

	it('supports a throwHttpErrors predicate', async () => {
		const fetch = async () => new Response('', {status: 404});
		const response = await Ky.create('https://example.com', {
			fetch,
			throwHttpErrors: status => status >= 500,
		});

		expect(response.status).toBe(404);
	});

	it('attaches parsed JSON data to HTTPError', async () => {
		const fetch = async () => jsonResponse({error: 'not found'}, {status: 404});

		const error = await Ky.create('https://example.com', {fetch}).catch(error => error);
		expect(error.name).toBe('HTTPError');
		expect(error.data).toEqual({error: 'not found'});
	});

	it('retries failed requests and eventually succeeds', async () => {
		let attempts = 0;
		const fetch = async () => {
			attempts++;
			if (attempts < 3) {
				return new Response('', {status: 503});
			}

			return new Response('recovered');
		};

		const text = await Ky.create('https://example.com', {
			fetch,
			retry: {limit: 3, delay: () => 0},
		}).text();

		expect(text).toBe('recovered');
		expect(attempts).toBe(3);
	});

	it('throws after exhausting retries', async () => {
		let attempts = 0;
		const fetch = async () => {
			attempts++;
			return new Response('', {status: 500});
		};

		await expect(
			Ky.create('https://example.com', {
				fetch,
				retry: {limit: 2, delay: () => 0},
			}),
		).rejects.toThrow(expect.objectContaining({name: 'HTTPError'}));

		expect(attempts).toBe(3);
	});

	it('does not retry when the method is not retriable', async () => {
		let attempts = 0;
		const fetch = async () => {
			attempts++;
			return new Response('', {status: 500});
		};

		await expect(
			Ky.create('https://example.com', {
				fetch,
				method: 'POST',
				retry: {limit: 2, delay: () => 0},
			}),
		).rejects.toThrow(expect.objectContaining({name: 'HTTPError'}));

		expect(attempts).toBe(1);
	});

	it('runs beforeError hooks to transform errors', async () => {
		const fetch = async () => new Response('', {status: 500});

		await expect(
			Ky.create('https://example.com', {
				fetch,
				retry: 0,
				hooks: {
					beforeError: [
						error => {
							error.message = `wrapped: ${error.message}`;
							return error;
						},
					],
				},
			}),
		).rejects.toThrow('wrapped:');
	});

	it('throws a RangeError when timeout exceeds the maximum', async () => {
		const fetch = async () => new Response('');

		await expect(
			Ky.create('https://example.com', {fetch, timeout: 2_147_483_648}),
		).rejects.toThrow(RangeError);
	});

	it('throws a RangeError when totalTimeout exceeds the maximum', async () => {
		const fetch = async () => new Response('');

		await expect(
			Ky.create('https://example.com', {fetch, totalTimeout: 2_147_483_648}),
		).rejects.toThrow(RangeError);
	});

	it('throws when the deprecated prefixUrl option is used', () => {
		expect(() =>
			Ky.create('https://example.com', {prefixUrl: 'https://example.com'} as any),
		).toThrow('The `prefixUrl` option has been renamed `prefix`');
	});

	it('throws for invalid input types', () => {
		expect(() => Ky.create(42 as any, {})).toThrow(TypeError);
	});

	it('rejects with a TypeError when input protocol is malformed with baseUrl', () => {
		expect(() =>
			Ky.create('https:example.com', {baseUrl: 'https://example.com'}),
		).toThrow('`input` url protocol must be followed by `//` when using `baseUrl`');
	});

	it('resolves relative input against baseUrl', async () => {
		let url = '';
		const fetch = async (request: Request) => {
			url = request.url;
			return new Response('');
		};

		await Ky.create('/api/v1', {
			fetch,
			baseUrl: 'https://example.com/root/',
		}).text();

		expect(url).toBe('https://example.com/root/api/v1');
	});

	it('prepends the prefix option to string input', async () => {
		let url = '';
		const fetch = async (request: Request) => {
			url = request.url;
			return new Response('');
		};

		await Ky.create('users', {fetch, prefix: 'https://example.com/api'}).text();
		expect(url).toBe('https://example.com/api/users');
	});

	it('uses parseJson for the json shortcut', async () => {
		const fetch = async () => new Response('{"a":1}', {
			headers: {'content-type': 'application/json'},
		});

		const result = await Ky.create('https://example.com', {
			fetch,
			parseJson: text => ({...JSON.parse(text), parsed: true}),
		}).json();

		expect(result).toEqual({a: 1, parsed: true});
	});

	it('validates JSON against a standard schema', async () => {
		const fetch = async () => jsonResponse({a: 1});

		const result = await Ky.create('https://example.com', {fetch}).json({
			'~standard': {
				version: 1,
				vendor: 'test',
				validate: (value: unknown) => ({value}),
			},
		});

		expect(result).toEqual({a: 1});
	});

	it('throws a SchemaValidationError when schema validation fails', async () => {
		const fetch = async () => jsonResponse({a: 'not a number'});

		await expect(
			Ky.create('https://example.com', {fetch}).json({
				'~standard': {
					version: 1,
					vendor: 'test',
					validate: (value: unknown) => ({
						value,
						issues: [{message: 'expected number'}],
					}),
				},
			}),
		).rejects.toThrow(expect.objectContaining({name: 'SchemaValidationError'}));
	});

	it('throws a TypeError for an invalid schema', async () => {
		const fetch = async () => jsonResponse({a: 1});

		await expect(
			Ky.create('https://example.com', {fetch}).json({} as any),
		).rejects.toThrow('The `schema` argument must follow the Standard Schema specification');
	});

	it('returns undefined for empty body with a schema', async () => {
		const fetch = async () =>
			new Response('', {headers: {'content-type': 'application/json'}});

		const result = await Ky.create('https://example.com', {fetch}).json({
			'~standard': {
				version: 1,
				vendor: 'test',
				validate: (value: unknown) => ({value}),
			},
		});

		expect(result).toBeUndefined();
	});

	it('wraps network errors in a NetworkError', async () => {
		const fetch = async () => {
			throw new TypeError('fetch failed');
		};

		await expect(
			Ky.create('https://example.com', {fetch, retry: 0}),
		).rejects.toThrow(expect.objectContaining({name: 'NetworkError'}));
	});

	it('rejects when the user-provided signal is already aborted', async () => {
		const fetch = async () => new Response('');
		const controller = new AbortController();
		controller.abort();

		await expect(
			Ky.create('https://example.com', {fetch, signal: controller.signal, retry: 0}),
		).rejects.toThrow();
	});

	it('supports beforeRequest hooks returning a response, skipping fetch', async () => {
		let called = false;
		const fetch = async () => {
			called = true;
			return new Response('');
		};

		const text = await Ky.create('https://example.com', {
			fetch,
			hooks: {
				beforeRequest: [
					() => new Response('from hook'),
				],
			},
		}).text();

		expect(text).toBe('from hook');
		expect(called).toBe(false);
	});

	it('supports beforeRetry hooks returning a response', async () => {
		let attempts = 0;
		const fetch = async () => {
			attempts++;
			return new Response('', {status: 500});
		};

		const text = await Ky.create('https://example.com', {
			fetch,
			retry: {limit: 2, delay: () => 0},
			hooks: {
				beforeRetry: [
					({retryCount}) => {
						if (retryCount === 1) {
							return new Response('from beforeRetry');
						}
					},
				],
			},
		}).text();

		expect(text).toBe('from beforeRetry');
		expect(attempts).toBe(1);
	});

	it('throws HTTPError from hook-provided error responses without retrying', async () => {
		let attempts = 0;
		const fetch = async () => {
			attempts++;
			return new Response('');
		};

		await expect(
			Ky.create('https://example.com', {
				fetch,
				retry: {limit: 3, delay: () => 0},
				hooks: {
					beforeRequest: [
						() => new Response('', {status: 500}),
					],
				},
			}),
		).rejects.toThrow(expect.objectContaining({name: 'HTTPError'}));

		expect(attempts).toBe(0);
	});

	it('throws a TypeError when onDownloadProgress is not a function', async () => {
		const fetch = async () => new Response('');

		await expect(
			Ky.create('https://example.com', {
				fetch,
				onDownloadProgress: 'nope' as any,
			}),
		).rejects.toThrow('The `onDownloadProgress` option must be a function');
	});

	it('throws a TypeError when onUploadProgress is not a function', () => {
		expect(() =>
			Ky.create('https://example.com', {
				fetch: async () => new Response(''),
				onUploadProgress: 'nope' as any,
			}),
		).toThrow('The `onUploadProgress` option must be a function');
	});

	it('supports the arrayBuffer shortcut', async () => {
		const fetch = async () => new Response(new Uint8Array([1, 2, 3]));
		const buffer = await Ky.create('https://example.com', {fetch}).arrayBuffer();
		expect(new Uint8Array(buffer)).toEqual(new Uint8Array([1, 2, 3]));
	});

	it('supports the blob shortcut', async () => {
		const fetch = async () => new Response('blob-data');
		const blob = await Ky.create('https://example.com', {fetch}).blob();
		expect(await blob.text()).toBe('blob-data');
	});
});
