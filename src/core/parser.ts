import type { Diagnostic, Language, Program } from "./types.ts";
import { lex, type Token } from "./lexer.ts";
import { lowerPythonForm } from "./python-form.ts";
import {
  sourceLocator,
  cover,
  SyntaxFailure,
  type SourceSpan,
} from "./source.ts";
import {
  nodeBase,
  type ProgramAst,
  type ImportAst,
  type AssignmentAst,
  type PipeStageAst,
  type ParameterAst,
  type ReturnAst,
  type FlowAst,
} from "./ast.ts";
import { lowerAst, type ProgramLocations } from "./lower.ts";
const languages = new Set([
  "wasm",
  "typescript",
  "javascript",
  "python",
  "c",
  "cpp",
  "csharp",
]);
export interface ParseResult {
  program: Program | null;
  ast: ProgramAst | null;
  locations: ProgramLocations | null;
  diagnostics: Diagnostic[];
}
/** Syntax only: semantic validation and execution remain separate. */
export function parse(source: string): ParseResult {
  try {
    const tokens = lex(source);
    // Validate legacy indentation, but parse ORIGINAL tokens for accurate ranges.
    lowerPythonForm(source);
    let cursor = 0;
    const peek = () => tokens[cursor];
    const isWord = (value: string) =>
      peek().kind === "identifier" && peek().value === value;
    const fail = (message: string, token = peek()): never => {
      throw new SyntaxFailure(message, token.span);
    };
    const expect = (value: string): Token => {
      const token = peek(),
        kind = /^[A-Za-z]/.test(value) ? "identifier" : "symbol";
      if (token.kind !== kind || token.value !== value)
        fail(`متوقع «${value}»، وُجد «${token.value.slice(0, 80)}».`);
      cursor++;
      return token;
    };
    const identifier = (): Token => {
      if (peek().kind !== "identifier")
        fail("متوقع اسم لاتيني للدالة أو المتغير.");
      return tokens[cursor++];
    };
    const semicolon = () => {
      if (peek().kind === "symbol" && peek().value === ";") cursor++;
    };
    const last = () => tokens[cursor - 1];
    const imports: ImportAst[] = [];
    while (isWord("use")) {
      const start = expect("use"),
        language = identifier();
      if (!languages.has(language.value))
        fail(`لغة غير مدعومة في هذا الإصدار: ${language.value}`, language);
      if (peek().kind !== "string")
        fail("اسم المكوّن يجب أن يكون بين علامتي اقتباس.");
      const component = tokens[cursor++];
      expect("as");
      const alias = identifier();
      semicolon();
      imports.push({
        ...nodeBase("Import", cover(start.span, last().span)),
        kind: "Import",
        language: language.value as Language,
        component: component.value,
        alias: alias.value,
      });
      if (imports.length > 16) fail("الحد الأقصى 16 استيرادًا.");
    }
    const syntax = isWord("def") ? "def" : "flow";
    const start = expect(syntax),
      name = identifier();
    expect("(");
    const parameterName = identifier();
    expect(":");
    const parameterType = identifier();
    expect(")");
    let outputType: Token | undefined;
    if (peek().kind === "symbol" && peek().value === "->") {
      expect("->");
      outputType = identifier();
    }
    expect(syntax === "def" ? ":" : "{");
    const parameter: ParameterAst = {
      ...nodeBase("Parameter", cover(parameterName.span, parameterType.span)),
      kind: "Parameter",
      name: parameterName.value,
      type: parameterType.value,
    };
    const assignments: AssignmentAst[] = [];
    const bareAssignment = () =>
      syntax === "def" &&
      peek().kind === "identifier" &&
      tokens[cursor + 1]?.kind === "symbol" &&
      tokens[cursor + 1]?.value === "=";
    while (isWord("let") || bareAssignment()) {
      const start = peek();
      if (!bareAssignment()) expect("let");
      const variable = identifier();
      expect("=");
      let awaited = false;
      if (isWord("await")) {
        expect("await");
        awaited = true;
      }
      const alias = identifier();
      expect(".");
      const method = identifier();
      expect("(");
      const argument = identifier();
      const end = expect(")");
      const call = {
        ...nodeBase("Call", cover(alias.span, end.span)),
        kind: "Call" as const,
        alias: alias.value,
        method: method.value,
        argument: argument.value,
      };
      semicolon();
      assignments.push({
        ...nodeBase("Assignment", cover(start.span, last().span)),
        kind: "Assignment",
        variable: variable.value,
        awaited,
        children: [call],
      });
      if (assignments.length > 24) fail("الحد الأقصى 24 خطوة.");
    }
    const returnStart = expect("return"),
      argument = identifier();
    const stages: PipeStageAst[] = [];
    while (peek().kind === "symbol" && peek().value === "|>") {
      const start = expect("|>"),
        alias = identifier();
      expect(".");
      const method = identifier();
      stages.push({
        ...nodeBase("PipeStage", cover(start.span, method.span)),
        kind: "PipeStage",
        alias: alias.value,
        method: method.value,
        aliasSpan: alias.span,
      });
      if (assignments.length + stages.length > 24) fail("الحد الأقصى 24 خطوة.");
    }
    semicolon();
    const returned: ReturnAst = {
      ...nodeBase("Return", cover(returnStart.span, last().span)),
      kind: "Return",
      argument: argument.value,
      argumentSpan: argument.span,
      children: stages,
    };
    if (syntax === "flow") expect("}");
    if (peek().kind !== "eof") fail("يسمح هذا الإصدار بتدفق واحد في الملف.");
    if (assignments.length + stages.length === 0)
      fail("أضف استدعاء مكوّن واحدًا على الأقل.");
    const flow: FlowAst = {
      ...nodeBase("Flow", cover(start.span, last().span)),
      kind: "Flow",
      name: name.value,
      ...(outputType ? { outputType: outputType.value, outputTypeSpan: outputType.span } : {}),
      children: [parameter, ...assignments, returned],
    };
    const ast: ProgramAst = {
      ...nodeBase("Program", sourceLocator(source).span(0, source.length)),
      kind: "Program",
      format: "nasaq-ast/1",
      syntax,
      children: [...imports, flow],
    };
    return { ...lowerAst(ast), ast, diagnostics: [] };
  } catch (error) {
    const failure = error as Error & {
      line?: number;
      span?: SourceSpan;
      code?: string;
    };
    const span =
      failure.span ??
      sourceLocator(source.slice(0, 32769)).lineSpan(failure.line ?? 1);
    return {
      program: null,
      ast: null,
      locations: null,
      diagnostics: [
        {
          severity: "error",
          line: span.startLine,
          code: failure.code ?? "SYNTAX",
          message: failure.message,
          span,
          category: "syntax",
          hint: "راجع صياغة الاستيراد والتعريف والاستدعاء في مواصفة نسق؛ الإزاحة في def أربع مسافات.",
        },
      ],
    };
  }
}
