#!/usr/bin/env node
/**
 * Command-line entry point.
 *
 *   tsx src/cli.ts functions --diff <file> --root <dir>
 *   tsx src/cli.ts analyze   --diff <file> --root <dir>
 *
 * `functions` prints the changed functions as JSON; `analyze` prints a
 * one-line summary of how many changed functions no test exercises.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseUnifiedDiff } from "./diff.js";
import { changedFunctions } from "./functions.js";
import { analyzeUsage } from "./untested.js";

interface Options {
  readonly diff: string;
  readonly root: string;
}

function parseArgs(argv: readonly string[]): { command: string; options: Options } {
  const [command, ...rest] = argv;
  if (command === undefined) {
    throw new Error("usage: cli <functions|analyze> --diff <file> [--root <dir>]");
  }
  let diff: string | undefined;
  let root = ".";
  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index];
    if (arg === "--diff") {
      diff = rest[index + 1];
      index += 1;
    } else if (arg === "--root") {
      root = rest[index + 1] ?? ".";
      index += 1;
    } else {
      throw new Error(`unknown argument: ${arg ?? ""}`);
    }
  }
  if (diff === undefined) {
    throw new Error("missing --diff <file>");
  }
  return { command, options: { diff, root } };
}

/** Runs the CLI and returns the process exit code. */
export function main(argv: readonly string[]): number {
  let parsed: { command: string; options: Options };
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }

  const { command, options } = parsed;
  const diffText = readFileSync(resolve(options.diff), "utf8");
  const root = resolve(options.root);
  const functions = changedFunctions(root, parseUnifiedDiff(diffText));

  if (command === "functions") {
    process.stdout.write(`${JSON.stringify(functions, null, 2)}\n`);
    return 0;
  }

  if (command === "analyze") {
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

  process.stderr.write(`unknown command: ${command}\n`);
  return 2;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main(process.argv.slice(2));
}
