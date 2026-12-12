import { lex, type Token } from "../core/lexer.ts";
import { parse, type ParseResult } from "../core/parser.ts";
import { sourceLocator, type SourceSpan } from "../core/source.ts";
import type { Diagnostic } from "../core/types.ts";

/** Source regions only: deliberately cannot be passed as ProgramAst or Program. */
export interface EditorRegion {
  kind: "import" | "header" | "assignment" | "return" | "error";
  status: "recognized" | "incomplete";
  span: SourceSpan;
}
export interface EditorDocument {
  format: "nasaq-editor/1";
  executable: false;
  complete: boolean;
  regions: EditorRegion[];
  diagnostics: Diagnostic[];
  limited: boolean;
}
export const RECOVERY_LIMITS = { diagnostics: 12, regions: 256, tokens: 8192 } as const;
class Expected extends Error {
  constructor(public token: Token, public expected: string[]) { super("incomplete editor region"); }
}
/** Bounded synchronization at import/header/statement boundaries, never synthesizing expressions. */
export function recoverEditor(source: string, strict: ParseResult = parse(source)): EditorDocument {
  const document: EditorDocument = { format: "nasaq-editor/1", executable: false, complete: !!strict.ast, regions: [], diagnostics: [], limited: false };
  if (strict.ast) {
    for (const node of strict.ast.children) {
      if (node.kind === "Import") document.regions.push({ kind: "import", status: "recognized", span: node.span });
      else if (node.kind === "Flow") {
        document.regions.push({ kind: "header", status: "recognized", span: sourceLocator(source).span(node.span.start, node.children[1].span.start) });
        for (const child of node.children.slice(1)) document.regions.push({ kind: child.kind === "Return" ? "return" : "assignment", status: "recognized", span: child.span });
      }
    }
    return document;
  }
  let tokens: Token[];
  try { tokens = lex(source); } catch {
    // A broken quoted string makes later lexical boundaries ambiguous; do not guess.
    document.diagnostics = strict.diagnostics;
    return document;
  }
  if (tokens.length > RECOVERY_LIMITS.tokens) {
    document.limited = true;
    document.diagnostics = [{ severity: "error", category: "syntax", code: "EDITOR_RECOVERY_LIMIT", line: 1, span: sourceLocator(source).span(0, 0), message: "بلغ التحليل التحريري حد العمل؛ قلّل حجم النص لاستعادة التفاصيل." }];
    return document;
  }
  let cursor = 0, def = false;
  const peek = () => tokens[cursor];
  const at = (value: string) => peek().value === value && peek().kind !== "string";
  const expect = (value: string) => {
    const token = peek();
    if (!at(value)) throw new Expected(token, [value]);
    cursor++; return token;
  };
  const identifier = () => {
    const token = peek();
    if (token.kind !== "identifier" || ["use", "flow", "def", "let", "return"].includes(token.value)) throw new Expected(token, ["identifier"]);
    cursor++; return token;
  };
  const optional = (value: string) => { if (at(value)) cursor++; };
  const boundary = () => peek().kind === "identifier" && (
    ["use", "flow", "def", "let", "return"].includes(peek().value) ||
    (def && tokens[cursor + 1]?.value === "="));
  while (peek().kind !== "eof") {
    if (document.diagnostics.length >= RECOVERY_LIMITS.diagnostics || document.regions.length >= RECOVERY_LIMITS.regions) { document.limited = true; break; }
    if (at("}")) { cursor++; continue; }
    const start = cursor;
    let kind: EditorRegion["kind"] = "error";
    try {
      if (at("use")) {
        kind = "import"; cursor++; identifier();
        if (peek().kind !== "string") throw new Expected(peek(), ["quoted-component"]);
        cursor++; expect("as"); identifier(); optional(";");
      } else if (at("flow") || at("def")) {
        kind = "header"; def = at("def"); cursor++; identifier(); expect("("); identifier(); expect(":"); identifier(); expect(")");
        if (at("->")) { cursor++; identifier(); }
        expect(def ? ":" : "{");
      } else if (at("let") || (def && tokens[cursor + 1]?.value === "=")) {
        kind = "assignment"; if (at("let")) cursor++;
        identifier(); expect("="); optional("await"); identifier(); expect("."); identifier(); expect("("); identifier(); expect(")"); optional(";");
      } else if (at("return")) {
        kind = "return"; cursor++; identifier();
        while (at("|>")) { cursor++; identifier(); expect("."); identifier(); }
        optional(";");
      } else throw new Expected(peek(), ["use", "flow", "def", "let", "return"]);
      document.regions.push({ kind, status: "recognized", span: { ...tokens[start].span, end: tokens[cursor - 1].span.end, endLine: tokens[cursor - 1].span.endLine, endColumn: tokens[cursor - 1].span.endColumn } });
    } catch (error) {
      if (!(error instanceof Expected)) throw error;
      const labels: Record<string, string> = { identifier: "اسم لاتيني", "quoted-component": "اسم مكوّن بين علامتي اقتباس" };
      const regions = { error: "العبارة", import: "الاستيراد", header: "التعريف", assignment: "الإسناد", return: "الإرجاع" };
      document.diagnostics.push({ severity: "error", category: "syntax", code: "EDITOR_EXPECTED_TOKEN", line: error.token.span.startLine, span: error.token.span, expected: error.expected, message: `متوقع ${error.expected.map(value => labels[value] ?? `«${value}»`).join(" أو ")} لإكمال ${regions[kind]}.` });
      // Advance at least one token; retain the next independent region as a recovery point.
      if (cursor === start) cursor++;
      while (peek().kind !== "eof" && !boundary() && !at("}")) cursor++;
      const end = peek().span.start;
      document.regions.push({ kind, status: "incomplete", span: sourceLocator(source).span(tokens[start].span.start, end) });
    }
  }
  if (!document.diagnostics.length) document.diagnostics = strict.diagnostics;
  return document;
}
