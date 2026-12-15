/**
 * Source mutations for one changed function.
 *
 * A generated test earns its place only if it can tell the real function from
 * a broken copy of it, so each mutant is a single, small, behaviour-changing
 * edit made through the TypeScript AST:
 *
 * - comparison operators flip (`<`/`>`, `<=`/`>=`, `===`/`!==`, `==`/`!=`)
 * - arithmetic operators flip (`+`/`-`)
 * - boolean literals flip (`true`/`false`)
 * - numeric literals change by one
 * - a returned expression becomes `undefined`
 *
 * At most six mutants are produced per function, in source order. Only nodes
 * inside the target function's own span are touched.
 */

import * as ts from "typescript";
import type { ChangedFunction } from "./functions.js";

/** One single-edit broken copy of a function. */
export interface Mutant {
  /** Stable identifier, `<functionId>#m<n>`. */
  readonly id: string;
  readonly functionId: string;
  /** Human-readable description of the edit. */
  readonly description: string;
  /** 1-based line of the edit. */
  readonly line: number;
  /** The whole module source with this one edit applied. */
  readonly mutatedSource: string;
}

/** Upper bound on mutants per function. */
export const MAX_MUTANTS_PER_FUNCTION = 6;

const BINARY_FLIPS: Readonly<Record<string, string>> = {
  "<": ">",
  ">": "<",
  "<=": ">=",
  ">=": "<=",
  "===": "!==",
  "!==": "===",
  "==": "!=",
  "!=": "==",
  "+": "-",
  "-": "+",
};

interface MutationSite {
  readonly position: number;
  readonly end: number;
  readonly replacement: string;
  readonly description: string;
}

function spanMatches(
  sourceFile: ts.SourceFile,
  node: ts.Node,
  func: ChangedFunction,
): boolean {
  const start = node.getStart(sourceFile);
  const end = Math.max(start, node.getEnd() - 1);
  const startLine =
    sourceFile.getLineAndCharacterOfPosition(start).line + 1;
  const endLine = sourceFile.getLineAndCharacterOfPosition(end).line + 1;
  return startLine === func.startLine && endLine === func.endLine;
}

function findTarget(
  sourceFile: ts.SourceFile,
  func: ChangedFunction,
): ts.Node | null {
  for (const statement of sourceFile.statements) {
    if (
      ts.isFunctionDeclaration(statement) &&
      statement.name?.text === func.name &&
      spanMatches(sourceFile, statement, func)
    ) {
      return statement;
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          declaration.name.text === func.name &&
          spanMatches(sourceFile, declaration, func)
        ) {
          return declaration;
        }
      }
    }
    if (
      ts.isClassDeclaration(statement) &&
      (statement.name?.text ?? "default") === func.className
    ) {
      for (const member of statement.members) {
        if (
          ts.isMethodDeclaration(member) &&
          (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) &&
          member.name.text === func.name &&
          spanMatches(sourceFile, member, func)
        ) {
          return member;
        }
      }
    }
  }
  return null;
}

function collectSites(
  sourceFile: ts.SourceFile,
  target: ts.Node,
): MutationSite[] {
  const sites: MutationSite[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.getText(sourceFile);
      const flipped = BINARY_FLIPS[operator];
      if (flipped !== undefined) {
        sites.push({
          position: node.operatorToken.getStart(sourceFile),
          end: node.operatorToken.getEnd(),
          replacement: flipped,
          description: `flip ${operator} to ${flipped}`,
        });
      }
    }

    if (
      node.kind === ts.SyntaxKind.TrueKeyword ||
      node.kind === ts.SyntaxKind.FalseKeyword
    ) {
      const original = node.getText(sourceFile);
      const flipped = node.kind === ts.SyntaxKind.TrueKeyword ? "false" : "true";
      sites.push({
        position: node.getStart(sourceFile),
        end: node.getEnd(),
        replacement: flipped,
        description: `flip ${original} to ${flipped}`,
      });
    }

    if (ts.isNumericLiteral(node)) {
      const value = Number(node.text);
      if (Number.isFinite(value)) {
        sites.push({
          position: node.getStart(sourceFile),
          end: node.getEnd(),
          replacement: String(value + 1),
          description: `change ${node.text} to ${value + 1}`,
        });
      }
    }

    if (
      ts.isReturnStatement(node) &&
      node.expression !== undefined &&
      node.expression.kind !== ts.SyntaxKind.UndefinedKeyword
    ) {
      sites.push({
        position: node.expression.getStart(sourceFile),
        end: node.expression.getEnd(),
        replacement: "undefined",
        description: "return undefined instead of the expression",
      });
    }

    ts.forEachChild(node, visit);
  };

  visit(target);
  return sites.sort((a, b) => a.position - b.position);
}

/**
 * Produces the mutants for one function.
 *
 * Returns an empty list when the function cannot be located or has no mutable
 * site; the caller must treat that as "not verifiable", not as "verified".
 */
export function mutateFunction(
  source: string,
  func: ChangedFunction,
): Mutant[] {
  const sourceFile = ts.createSourceFile(
    func.file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const target = findTarget(sourceFile, func);
  if (target === null) {
    return [];
  }

  return collectSites(sourceFile, target)
    .slice(0, MAX_MUTANTS_PER_FUNCTION)
    .map((site, index) => ({
      id: `${func.id}#m${index + 1}`,
      functionId: func.id,
      description: site.description,
      line: sourceFile.getLineAndCharacterOfPosition(site.position).line + 1,
      mutatedSource:
        source.slice(0, site.position) +
        site.replacement +
        source.slice(site.end),
    }));
}
