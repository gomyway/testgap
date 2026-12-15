#!/usr/bin/env node
/**
 * Command-line entry point.
 *
 *   tsx src/cli.ts functions --diff <file> --root <dir>
 *   tsx src/cli.ts analyze   --diff <file> --root <dir>
 *   tsx src/cli.ts ping      [--mock <response.json>] [--model <id>]
 *
 * `functions` prints the changed functions as JSON; `analyze` prints a
 * one-line summary of how many changed functions no test exercises; `ping`
 * sends one tiny completion to Fireworks and prints the model, token count and
 * duration it received.
 *
 * `--mock <file>` answers the request from a canned chat-completion JSON file
 * instead of the network, and labels the output as mocked.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseUnifiedDiff } from "./diff.js";
import { changedFunctions } from "./functions.js";
import { chatComplete, hasApiKey, LlmError } from "./llm.js";
import { analyzeUsage } from "./untested.js";

interface Options {
  readonly diff: string | null;
  readonly root: string;
  readonly mock: string | null;
  readonly baseUrl: string | null;
  readonly model: string | null;
}

const USAGE =
  "usage: cli <functions|analyze|ping> [--diff <file>] [--root <dir>] " +
  "[--mock <response.json>] [--base-url <url>] [--model <id>]";

function parseArgs(argv: readonly string[]): {
  command: string;
  options: Options;
} {
  const [command, ...rest] = argv;
  if (command === undefined) {
    throw new Error(USAGE);
  }
  let diff: string | null = null;
  let root = ".";
  let mock: string | null = null;
  let baseUrl: string | null = null;
  let model: string | null = null;

  const valueOf = (index: number, flag: string): string => {
    const value = rest[index + 1];
    if (value === undefined) {
      throw new Error(`missing value for ${flag}`);
    }
    return value;
  };

  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index];
    if (arg === "--diff") {
      diff = valueOf(index, "--diff");
      index += 1;
    } else if (arg === "--root") {
      root = valueOf(index, "--root");
      index += 1;
    } else if (arg === "--mock") {
      mock = valueOf(index, "--mock");
      index += 1;
    } else if (arg === "--base-url") {
      baseUrl = valueOf(index, "--base-url");
      index += 1;
    } else if (arg === "--model") {
      model = valueOf(index, "--model");
      index += 1;
    } else {
      throw new Error(`unknown argument: ${arg ?? ""}`);
    }
  }

  return { command, options: { diff, root, mock, baseUrl, model } };
}

function requireDiff(options: Options): string {
  if (options.diff === null) {
    throw new Error("missing --diff <file>");
  }
  return options.diff;
}

async function runPing(options: Options): Promise<number> {
  if (!hasApiKey()) {
    process.stderr.write("FIREWORKS_API_KEY not set\n");
    return 2;
  }

  let fetchImpl: typeof fetch | undefined;
  let mocked = false;
  if (options.mock !== null) {
    const canned = readFileSync(resolve(options.mock), "utf8");
    mocked = true;
    fetchImpl = async () =>
      new Response(canned, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
  }

  try {
    const result = await chatComplete({
      messages: [{ role: "user", content: "Reply with the single word: pong." }],
      maxTokens: 16,
      ...(fetchImpl === undefined ? {} : { fetchImpl }),
      ...(options.baseUrl === null ? {} : { baseUrl: options.baseUrl }),
      ...(options.model === null ? {} : { model: options.model }),
    });
    const suffix = mocked ? " (mocked)" : "";
    process.stdout.write(
      `model=${result.model} tokens=${result.usage.totalTokens} ms=${result.ms}${suffix}\n`,
    );
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return error instanceof LlmError ? 1 : 2;
  }
}

/** Runs the CLI and returns the process exit code. */
export async function main(argv: readonly string[]): Promise<number> {
  let parsed: { command: string; options: Options };
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }

  const { command, options } = parsed;

  if (command === "ping") {
    return runPing(options);
  }

  if (command !== "functions" && command !== "analyze") {
    process.stderr.write(`unknown command: ${command}\n`);
    return 2;
  }

  let diffPath: string;
  try {
    diffPath = requireDiff(options);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }

  const diffText = readFileSync(resolve(diffPath), "utf8");
  const root = resolve(options.root);
  const functions = changedFunctions(root, parseUnifiedDiff(diffText));

  if (command === "functions") {
    process.stdout.write(`${JSON.stringify(functions, null, 2)}\n`);
    return 0;
  }

  const usage = analyzeUsage(root, functions);
  const untested = usage
    .filter((entry) => !entry.tested)
    .map((entry) => entry.function.name)
    .sort();
  const names = untested.length > 0 ? untested.join(", ") : "none";
  process.stdout.write(
    `${usage.length} changed, ${untested.length} untested: ${names}\n`,
  );
  return 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = await main(process.argv.slice(2));
}
