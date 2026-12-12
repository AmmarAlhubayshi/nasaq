import { parse, type ParseResult } from "./parser.ts";
import { lex, type Token } from "./lexer.ts";
import { analyze, analyzeWithSyntax } from "./analyze.ts";
import { findComponent } from "./registry.ts";
import type { AstNode } from "./ast.ts";
import type { SourceSpan } from "./source.ts";
import { versionSupport } from "./version-support.ts";
import { ToolingError } from "./tooling-error.ts";
import { recoverEditor } from "../editor/recovery.ts";
export { ToolingError } from "./tooling-error.ts";
export { formatSource } from "./formatter.ts";

export interface TextEdit { start: number; end: number; text: string }
export function applyEdits(source: string, edits: TextEdit[]): string {
  let end = source.length;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    if (!Number.isInteger(edit.start) || !Number.isInteger(edit.end) || edit.start < 0 || edit.end < edit.start || edit.end > end)
      throw new ToolingError("INVALID_EDITS", "Invalid or overlapping edits");
    source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
    end = edit.start;
  }
  return source;
}
function syntax(source: string) {
  const result = parse(source);
  if (!result.ast || !result.program) throw new ToolingError("INVALID_SYNTAX", result.diagnostics[0]?.message ?? "صياغة المصدر غير صالحة.");
  return result;
}
export interface VariableSymbol { name: string; definition: SourceSpan; references: SourceSpan[] }
/** Single-flow variable scope only; aliases and methods are deliberately separate. */
export function variableSymbols(source: string): VariableSymbol[] {
  return collectSymbols(syntax(source), lex(source));
}
function collectSymbols(parsed: ParseResult, tokens: Token[]): VariableSymbol[] {
  const symbols: VariableSymbol[] = [];
  const tokenIn = (node: AstNode, value: string) => tokens.find(t => t.kind === "identifier" && t.value === value && t.span.start >= node.span.start && t.span.end <= node.span.end)!;
  const reference = (token: Token) => {
    const symbol = [...symbols].reverse().find(s => s.name === token.value);
    if (symbol) symbol.references.push(token.span);
  };
  const visit = (node: AstNode) => {
    if (node.kind === "Parameter") {
      const n = node as import("./ast.ts").ParameterAst;
      symbols.push({ name: n.name, definition: tokenIn(n, n.name).span, references: [] });
    } else if (node.kind === "Assignment") {
      const n = node as import("./ast.ts").AssignmentAst, call = n.children[0];
      const argument = tokens.find(t => t.span.start >= call.span.start && t.span.end <= call.span.end && t.value === call.argument && tokens[tokens.indexOf(t) - 1]?.value === "(")!;
      reference(argument);
      const declaration = tokens.filter(t => t.span.start >= n.span.start && t.span.end <= call.span.start).find(t => t.value === n.variable && tokens[tokens.indexOf(t) + 1]?.value === "=")!;
      symbols.push({ name: n.variable, definition: declaration.span, references: [] });
      return;
    } else if (node.kind === "Return") {
      const n = node as import("./ast.ts").ReturnAst;
      reference({ kind: "identifier", value: n.argument, span: n.argumentSpan });
    }
    node.children.forEach(visit);
  };
  visit(parsed.ast!);
  return symbols;
}
export function symbolAt(source: string, offset: number) {
  if (!Number.isInteger(offset) || offset < 0 || offset >= source.length) return null;
  return variableSymbols(source).find(s => [s.definition, ...s.references].some(p => p.start <= offset && offset < p.end)) ?? null;
}
export function lintSource(source: string) {
  const analysis = analyze(source);
  if (!analysis.valid) return analysis.diagnostics;
  return [...analysis.diagnostics, ...variableSymbols(source).filter(s => !s.references.length).map(s => ({
    severity: "warning" as const, category: "semantic" as const, code: "UNUSED_VARIABLE", line: s.definition.startLine,
    span: s.definition, message: `المتغير «${s.name}» غير مستخدم.`,
  }))];
}
export function renameVariable(source: string, offset: number, name: string) {
  if (!analyze(source).valid) throw new ToolingError("SOURCE_INVALID", "Rename requires a semantically valid program");
  const symbol = symbolAt(source, offset);
  if (!symbol) throw new ToolingError("NO_VARIABLE", "Select a variable definition or reference");
  const parsed = syntax(source), aliases = parsed.program!.imports.map(i => i.alias);
  if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(name) || ["use", "as", "flow", "def", "let", "await", "return", ...aliases].includes(name) || variableSymbols(source).some(s => s !== symbol && s.name === name && s.name !== symbol.name))
    throw new ToolingError("NAME_CONFLICT", "Unsafe or conflicting variable name");
  const edits = [symbol.definition, ...symbol.references].map(span => ({ start: span.start, end: span.end, text: name }));
  const text = applyEdits(source, edits);
  if (!analyze(text).valid) throw new ToolingError("RENAME_INVALID", "Rename validation failed");
  return { text, edits, execution: "not-performed" as const };
}
/** Registry-driven member completion. Source must currently parse; no recovery AST. */
export function completeMembers(source: string, alias: string) {
  const imported = syntax(source).program!.imports.find(i => i.alias === alias);
  if (!imported) return [];
  const component = findComponent(imported.language, imported.component);
  return component ? [{ label: component.method, input: component.input, output: component.output, version: component.version }] : [];
}
export function hoverAt(source: string, offset: number) {
  const symbol = symbolAt(source, offset);
  if (symbol) {
    const analysis = analyze(source);
    const type = analysis.valid ? symbol.name === analysis.program!.parameter
      ? analysis.program!.inputType : analysis.steps.find(s => s.variable === symbol.name)?.outputType ?? null : null;
    return { kind: "variable", name: symbol.name, type, definition: symbol.definition, references: symbol.references.length };
  }
  const token = lex(source).find(t => t.span.start <= offset && offset < t.span.end);
  if (!token) return null;
  const members = completeMembers(source, token.value);
  return members.length ? { kind: "component", alias: token.value, members } : null;
}
export function compatibility(version: string) {
  return versionSupport(version);
}

/** Snapshot belongs to exactly one source string; no global cache or execution authority. */
export function createToolingSnapshot(source: string) {
  const { parsed, analysis: strictAnalysis } = analyzeWithSyntax(source);
  const editorDocument = recoverEditor(source, parsed);
  const analysis = parsed.ast ? strictAnalysis : { ...strictAnalysis, diagnostics: editorDocument.diagnostics };
  const symbols = parsed.ast ? collectSymbols(parsed, lex(source)) : [];
  const issues = analysis.valid ? [...analysis.diagnostics, ...symbols.filter(s => !s.references.length).map(s => ({
    severity: "warning" as const, category: "semantic" as const, code: "UNUSED_VARIABLE", line: s.definition.startLine,
    span: s.definition, message: `المتغير «${s.name}» غير مستخدم.`,
  }))] : analysis.diagnostics;
  const types = new Map<string, string>();
  if (analysis.valid && analysis.program) {
    types.set(analysis.program.parameter, analysis.program.inputType);
    for (const step of analysis.steps) types.set(step.variable, step.outputType);
  }
  const members = (parsed.program?.imports ?? []).flatMap(item => {
    const component = findComponent(item.language, item.component);
    return component ? [{ alias: item.alias, label: component.method, input: component.input, output: component.output, version: component.version }] : [];
  });
  return { analysis, editorDocument, parameterSpan: parsed.locations?.parameter, symbols, issues, types, members, error: parsed.ast ? "" : parsed.diagnostics[0]?.message ?? "Invalid syntax" };
}
