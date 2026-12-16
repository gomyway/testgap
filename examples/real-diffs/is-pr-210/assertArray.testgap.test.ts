import { describe, it, expect } from "vitest";
import { assertArray } from "../source/index.js";

describe("assertArray", () => {
	it("does not throw for arrays", () => {
		expect(() => assertArray([])).not.toThrow();
		expect(() => assertArray([1, 2, 3])).not.toThrow();
		expect(() => assertArray(["a", "b"])).not.toThrow();
	});

	it("throws a TypeError with the default message for non-array values", () => {
		expect(() => assertArray("not an array")).toThrow(
			new TypeError("Expected value which is `Array`, received value of type `string`."),
		);
		expect(() => assertArray(123)).toThrow(
			new TypeError("Expected value which is `Array`, received value of type `number`."),
		);
		expect(() => assertArray(null)).toThrow(
			new TypeError("Expected value which is `Array`, received value of type `null`."),
		);
		expect(() => assertArray(undefined)).toThrow(
			new TypeError("Expected value which is `Array`, received value of type `undefined`."),
		);
		expect(() => assertArray({})).toThrow(
			new TypeError("Expected value which is `Array`, received value of type `Object`."),
		);
		expect(() => assertArray(true)).toThrow(
			new TypeError("Expected value which is `Array`, received value of type `boolean`."),
		);
	});

	it("uses a custom error message when provided", () => {
		expect(() => assertArray("not an array", undefined, "custom message")).toThrow(
			new TypeError("custom message"),
		);
	});

	it("calls the assertion for each element with the provided message", () => {
		const calls: Array<[unknown, string | undefined]> = [];

		function assertion(element: unknown, message?: string): asserts element is string {
			calls.push([element, message]);
			if (typeof element !== "string") {
				throw new TypeError("Element is not a string");
			}
		}

		expect(() => assertArray<string>(["a", "b"], assertion, "custom message")).not.toThrow();
		expect(calls).toEqual([
			["a", "custom message"],
			["b", "custom message"],
		]);
	});

	it("does not call the assertion for an empty array", () => {
		let called = false;

		function assertion(_element: unknown, _message?: string): asserts _element is string {
			called = true;
		}

		expect(() => assertArray<string>([], assertion)).not.toThrow();
		expect(called).toBe(false);
	});

	it("does not call the assertion when the value is not an array", () => {
		let called = false;

		function assertion(_element: unknown, _message?: string): asserts _element is string {
			called = true;
		}

		expect(() => assertArray("not an array", assertion)).toThrow(TypeError);
		expect(called).toBe(false);
	});

	it("propagates errors thrown by the assertion and stops iterating", () => {
		const calls: unknown[] = [];

		function assertion(element: unknown, _message?: string): asserts element is string {
			calls.push(element);
			if (typeof element !== "string") {
				throw new TypeError("Element is not a string");
			}
		}

		expect(() => assertArray<string>(["a", 2, "c"], assertion)).toThrow(
			new TypeError("Element is not a string"),
		);
		expect(calls).toEqual(["a", 2]);
	});
});
