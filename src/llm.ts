/**
 * Minimal client for the OpenAI-compatible Fireworks chat completions API.
 *
 * The model comes from `TESTGAP_MODEL` and defaults to an open-weight model id
 * served by Fireworks. The API key is read only from `FIREWORKS_API_KEY` in the
 * environment; nothing is read from disk or from repository files.
 *
 * Transient failures (HTTP 429 and 5xx) are retried with exponential backoff.
 * Every other failure is raised immediately as an `LlmError`.
 */

import { modelId } from "./config.js";

export { DEFAULT_MODEL, modelId } from "./config.js";

/** One message in the chat transcript. */
export interface ChatMessage {
  readonly role: "system" | "user" | "assistant";
  readonly content: string;
}

/** Token accounting reported by the provider. */
export interface LlmUsage {
  readonly promptTokens: number;
  readonly completionTokens: number;
  /** Reasoning tokens the provider broke out of the completion tokens. */
  readonly reasoningTokens: number;
  readonly totalTokens: number;
}

/** One provider attempt inside a single generation call. */
export interface LlmAttempt {
  /** Model the provider reported for this attempt. */
  readonly model: string;
  readonly finishReason: string | null;
  readonly usage: LlmUsage;
}

/** Result of a successful completion. */
export interface LlmResult {
  readonly text: string;
  readonly model: string;
  readonly usage: LlmUsage;
  /** Wall-clock duration of the call, including retries, in milliseconds. */
  readonly ms: number;
  /**
   * `finish_reason` from the response; `length` means the output was cut off
   * at the token budget (the call already retried once with the budget
   * raised to the cap and low reasoning effort).
   */
  readonly finishReason: string | null;
  /** Number of retries inside this single generation call. */
  readonly retryCount: number;
  /** Every provider attempt made for this generation call, in order. */
  readonly attempts: readonly LlmAttempt[];
}

/** Options for one completion request. */
export interface ChatOptions {
  readonly messages: readonly ChatMessage[];
  readonly model?: string;
  readonly maxTokens?: number;
  readonly temperature?: number;
  /**
   * Accept a well-formed 200 response whose text is empty (used by the
   * model probe, where a reasoning model may spend the whole budget before
   * emitting text).
   */
  readonly allowEmptyText?: boolean;
  /**
   * Key override for mocked runs and tests. The CLI leaves this unset, so
   * real requests always read the key from the environment.
   */
  readonly apiKey?: string;
  /** Overrides the HTTP client; used by tests and by mocked runs. */
  readonly fetchImpl?: typeof fetch;
  /** Overrides the API base URL; used by tests and by mocked runs. */
  readonly baseUrl?: string;
  /** Retries after the first attempt. Default 3. */
  readonly maxRetries?: number;
  /** Overrides the backoff delay; used by tests. */
  readonly sleep?: (ms: number) => Promise<void>;
  /**
   * Receives one line whenever a cut-off answer (finish_reason length) is
   * retried or cannot be raised further. Defaults to stderr.
   */
  readonly log?: (line: string) => void;
}

/** Details a failed attempt can still carry from the provider response. */
export interface LlmErrorDetails {
  readonly usage?: LlmUsage;
  readonly model?: string;
  readonly attempts?: readonly LlmAttempt[];
  readonly retryCount?: number;
}

/** A failed completion request. */
export class LlmError extends Error {
  readonly status: number | null;
  /** Usage the provider reported for the failed attempt, when it did. */
  readonly usage?: LlmUsage | undefined;
  /** Model the provider reported for the failed attempt, when it did. */
  readonly model?: string | undefined;
  /** Every provider attempt made for this generation call, when known. */
  readonly attempts?: readonly LlmAttempt[] | undefined;
  /** Retries made inside this generation call, when known. */
  readonly retryCount?: number | undefined;

  constructor(
    message: string,
    status: number | null,
    details?: LlmErrorDetails,
  ) {
    super(message);
    this.name = "LlmError";
    this.status = status;
    this.usage = details?.usage;
    this.model = details?.model;
    this.attempts = details?.attempts;
    this.retryCount = details?.retryCount;
  }
}

/** Public, documented Fireworks inference base URL. */
export const DEFAULT_BASE_URL = "https://api.fireworks.ai/inference/v1";

const BASE_BACKOFF_MS = 250;
const MAX_BACKOFF_MS = 4_000;
/** Largest budget a cut-off retry may raise max_tokens to. */
export const MAX_TOKENS_CAP = 32_768;

/** Whether a key is present. Never returns or logs the key itself. */
export function hasApiKey(): boolean {
  const key = process.env["FIREWORKS_API_KEY"];
  return key !== undefined && key.length > 0;
}

function backoffMs(attempt: number): number {
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

interface ChatCompletionResponse {
  readonly model?: string;
  readonly choices?: readonly {
    readonly message?: { readonly content?: string };
    readonly finish_reason?: string;
  }[];
  readonly usage?: {
    readonly prompt_tokens?: number;
    readonly completion_tokens?: number;
    readonly total_tokens?: number;
    readonly completion_tokens_details?: {
      readonly reasoning_tokens?: number;
    };
  };
}

function readUsage(response: ChatCompletionResponse): LlmUsage {
  const usage = response.usage;
  const promptTokens = usage?.prompt_tokens ?? 0;
  const completionTokens = usage?.completion_tokens ?? 0;
  return {
    promptTokens,
    completionTokens,
    reasoningTokens:
      usage?.completion_tokens_details?.reasoning_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? promptTokens + completionTokens,
  };
}

/**
 * Requests one chat completion and returns the text, model, usage and elapsed
 * time.
 *
 * Throws `LlmError` when the key is missing, when the request fails
 * permanently, or when every retry is exhausted.
 */
export async function chatComplete(options: ChatOptions): Promise<LlmResult> {
  const apiKey = options.apiKey ?? process.env["FIREWORKS_API_KEY"];
  if (apiKey === undefined || apiKey.length === 0) {
    throw new LlmError("FIREWORKS_API_KEY not set", null);
  }

  const doFetch = options.fetchImpl ?? fetch;
  const baseUrl =
    options.baseUrl ??
    process.env["TESTGAP_FIREWORKS_BASE_URL"] ??
    DEFAULT_BASE_URL;
  const url = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const model = options.model ?? modelId();
  const maxRetries = options.maxRetries ?? 3;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const log = options.log ?? ((line: string) => process.stderr.write(`${line}\n`));

  let currentMaxTokens = options.maxTokens ?? 256;
  let currentModel = model;
  let lengthRetried = false;
  let autoRetried = false;
  let fetchRetried = false;
  const attempts: LlmAttempt[] = [];
  const totalUsage = (): LlmUsage =>
    attempts.reduce<LlmUsage>(
      (sum, entry) => ({
        promptTokens: sum.promptTokens + entry.usage.promptTokens,
        completionTokens: sum.completionTokens + entry.usage.completionTokens,
        reasoningTokens: sum.reasoningTokens + entry.usage.reasoningTokens,
        totalTokens: sum.totalTokens + entry.usage.totalTokens,
      }),
      { promptTokens: 0, completionTokens: 0, reasoningTokens: 0, totalTokens: 0 },
    );

  const started = Date.now();
  for (let attempt = 0; ; attempt += 1) {
    const body = JSON.stringify({
      model: currentModel,
      messages: options.messages,
      max_tokens: currentMaxTokens,
      temperature: options.temperature ?? 0,
      // The cut-off retry sends the answer budget to the cap and asks the
      // model to spend less of it on reasoning, so more of it is left for
      // the test file itself.
      ...(lengthRetried ? { reasoning_effort: "low" } : {}),
    });
    let response: Response;
    try {
      response = await doFetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const cause = (error as { cause?: { code?: string } }).cause?.code;
      const transient =
        /fetch failed/i.test(message) ||
        (typeof cause === "string" &&
          [
            "ECONNRESET",
            "ECONNREFUSED",
            "ETIMEDOUT",
            "EAI_AGAIN",
            "ENOTFOUND",
            "UND_ERR_SOCKET",
            "UND_ERR_CONNECT_TIMEOUT",
          ].includes(cause));
      if (transient && !fetchRetried) {
        // A transient transport failure gets one retry with backoff, at most
        // two attempts in all; the failed attempt has no usage to count.
        fetchRetried = true;
        log(
          `generation request failed with a transient fetch error (${message}); retrying once with backoff`,
        );
        await sleep(backoffMs(0));
        continue;
      }
      throw new LlmError(`generation request failed: ${message}`, null);
    }

    if (response.ok) {
      let data: ChatCompletionResponse;
      try {
        data = (await response.json()) as ChatCompletionResponse;
      } catch {
        throw new LlmError(
          `model response JSON was invalid (HTTP ${response.status})`,
          response.status,
        );
      }
      const text = data.choices?.[0]?.message?.content ?? "";
      const finishReason = data.choices?.[0]?.finish_reason ?? null;
      const reportedModel = data.model ?? currentModel;
      attempts.push({
        model: reportedModel,
        finishReason,
        usage: readUsage(data),
      });
      if (
        finishReason === "length" &&
        !lengthRetried &&
        options.allowEmptyText !== true
      ) {
        // Output was cut off at the budget (reasoning tokens can consume
        // part of it): retry once with the budget raised close to the cap
        // and low reasoning effort, so a larger function fits.
        const raised =
          currentMaxTokens >= MAX_TOKENS_CAP
            ? currentMaxTokens
            : MAX_TOKENS_CAP;
        if (raised > currentMaxTokens) {
          lengthRetried = true;
          log(
            `model answer cut off at the token budget (finish_reason: length); retrying once with max_tokens=${currentMaxTokens} raised to ${raised} and low reasoning effort`,
          );
          currentMaxTokens = raised;
          continue;
        }
        log(
          `model answer cut off at the token budget (finish_reason: length); max_tokens is already at the cap (${MAX_TOKENS_CAP})`,
        );
      }
      if (text.trim().length === 0 && options.allowEmptyText !== true) {
        if (!autoRetried) {
          // Still empty after the raised-budget retry: one more fresh call on
          // model auto so the route can pick another model.
          autoRetried = true;
          currentModel = "auto";
          log(
            `model returned an empty answer (finish_reason: ${
              finishReason ?? "none"
            }); retrying once as a fresh call with model auto`,
          );
          continue;
        }
        throw new LlmError(
          `model returned an empty answer: text was empty (HTTP ${response.status}, finish_reason: ${
            finishReason ?? "none"
          })`,
          response.status,
          {
            usage: totalUsage(),
            model: reportedModel,
            attempts,
            retryCount: attempts.length - 1,
          },
        );
      }
      return {
        text,
        model: reportedModel,
        usage: totalUsage(),
        ms: Date.now() - started,
        finishReason,
        retryCount: attempts.length - 1,
        attempts,
      };
    }

    const status = response.status;
    const retryable = status === 429 || status >= 500;
    if (retryable && attempt < maxRetries) {
      await sleep(backoffMs(attempt));
      continue;
    }

    const detail = (await response.text()).slice(0, 500);
    throw new LlmError(
      `chat completion failed with HTTP ${status}${
        detail.length > 0 ? `: ${detail}` : ""
      }`,
      status,
    );
  }
}

/** Default token budget for the small model probe. */
export const PROBE_MAX_TOKENS = 1024;

/** Options for the model probe. */
export interface ProbeOptions {
  readonly model: string;
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  readonly apiKey?: string;
  readonly maxTokens?: number;
  readonly sleep?: (ms: number) => Promise<void>;
}

/**
 * Makes one small call to check that a model answers at all.
 *
 * A 200 response with a well-formed body passes even when the text is empty,
 * because a reasoning model can spend the whole budget before emitting text.
 */
export async function probeModel(options: ProbeOptions): Promise<LlmResult> {
  return chatComplete({
    messages: [{ role: "user", content: "ping" }],
    model: options.model,
    maxTokens: options.maxTokens ?? PROBE_MAX_TOKENS,
    allowEmptyText: true,
    ...(options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl }),
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
    ...(options.apiKey === undefined ? {} : { apiKey: options.apiKey }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
  });
}
