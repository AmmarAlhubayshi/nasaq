import type { Language } from "./types.ts";
import { sourceLocator, type SourceSpan } from "./source.ts";
export interface NodeBase {
  kind: string;
  id: string;
  span: SourceSpan;
  children: AstNode[];
}
export const LANGUAGE_VERSION = "nasaq-language/0.2";
export interface ImportAst extends NodeBase {
  kind: "Import";
  language: Language;
  component: string;
  alias: string;
}
export interface ParameterAst extends NodeBase {
  kind: "Parameter";
  name: string;
  type: string;
}
export interface CallAst extends NodeBase {
  kind: "Call";
  alias: string;
  method: string;
  argument: string;
}
export interface AssignmentAst extends NodeBase {
  kind: "Assignment";
  variable: string;
  awaited: boolean;
  children: CallAst[];
}
export interface PipeStageAst extends NodeBase {
  kind: "PipeStage";
  alias: string;
  method: string;
  aliasSpan: SourceSpan;
}
export interface ReturnAst extends NodeBase {
  kind: "Return";
  argument: string;
  argumentSpan: SourceSpan;
  children: PipeStageAst[];
}
export interface FlowAst extends NodeBase {
  outputType?: string;
  outputTypeSpan?: SourceSpan;
  kind: "Flow";
  name: string;
  children: Array<ParameterAst | AssignmentAst | ReturnAst>;
}
export interface ProgramAst extends NodeBase {
  kind: "Program";
  format: "nasaq-ast/1";
  syntax: "flow" | "def";
  children: Array<ImportAst | FlowAst>;
}
export type AstNode =
  | ProgramAst
  | ImportAst
  | FlowAst
  | ParameterAst
  | AssignmentAst
  | CallAst
  | ReturnAst
  | PipeStageAst;
export const nodeBase = (kind: string, span: SourceSpan) => ({
  kind,
  id: `${kind}:${span.start}:${span.end}`,
  span,
  children: [],
});

/** Internal syntax-tree integrity check, not an untrusted AST execution API. */
export function validateAst(ast: ProgramAst, source: string): string[] {
  const issues: string[] = [],
    seen = new Set<AstNode>(),
    locate = sourceLocator(source);
  const allowed: Record<string, string[]> = {
    Program: ["Import", "Flow"],
    Flow: ["Parameter", "Assignment", "Return"],
    Assignment: ["Call"],
    Return: ["PipeStage"],
    Import: [],
    Parameter: [],
    Call: [],
    PipeStage: [],
  };
  const visit = (node: AstNode, parent?: AstNode, depth = 0) => {
    if (seen.has(node) || seen.size >= 256 || depth > 8) {
      issues.push("AST cycle or resource limit");
      return;
    }
    seen.add(node);
    const { span } = node;
    if (
      !Number.isInteger(span.start) ||
      !Number.isInteger(span.end) ||
      span.start < 0 ||
      span.end < span.start ||
      span.end > source.length
    ) {
      issues.push("Invalid source bounds");
      return;
    }
    const expected = locate.span(span.start, span.end);
    if (node.kind === "Flow") {
      const flow = node as FlowAst;
      if (!!flow.outputType !== !!flow.outputTypeSpan) issues.push("Incomplete output annotation");
      if (flow.outputTypeSpan) {
        const output = flow.outputTypeSpan;
        const actual = locate.span(output.start, output.end);
        if (output.start < span.start || output.end > span.end || source.slice(output.start, output.end) !== flow.outputType ||
          (Object.keys(actual) as Array<keyof SourceSpan>).some(key => output[key] !== actual[key])) issues.push("Invalid output annotation span");
      }
    }
    if (
      (Object.keys(expected) as Array<keyof SourceSpan>).some(
        (key) => span[key] !== expected[key],
      )
    )
      issues.push("Incorrect source location");
    if (
      parent &&
      (span.start < parent.span.start || span.end > parent.span.end)
    )
      issues.push("Child outside parent");
    if (!Object.hasOwn(allowed, node.kind)) {
      issues.push("Unknown AST node");
      return;
    }
    let end = span.start;
    for (const child of node.children) {
      if (!allowed[node.kind].includes(child.kind))
        issues.push("Invalid AST child kind");
      if (child.span.start < end)
        issues.push("Overlapping or unordered children");
      end = child.span.end;
      visit(child, node, depth + 1);
    }
  };
  if (
    ast.kind !== "Program" ||
    ast.format !== "nasaq-ast/1" ||
    ast.children.filter((n) => n.kind === "Flow").length !== 1
  )
    issues.push("Invalid AST root");
  visit(ast);
  return issues;
}
