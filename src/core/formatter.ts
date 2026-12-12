import { parse } from "./parser.ts";
import { lexWithTrivia, type CodeLexeme, type Lexeme } from "./lexer.ts";
import { ToolingError } from "./tooling-error.ts";
import type { AstNode, FlowAst } from "./ast.ts";
import type { Program } from "./types.ts";

function invocationShape(program: Program) {
  return { ...program, imports: program.imports.map(({ line, ...item }) => item), steps: program.steps.map(({ line, ...item }) => item) };
}
const significant = (stream: Lexeme[]) => stream.filter(item => item.kind !== "whitespace").map(item => [item.kind, item.text]);
export function formatSource(source: string): string {
  const parsed = parse(source);
  if (!parsed.ast || !parsed.program) throw new ToolingError("INVALID_SYNTAX", parsed.diagnostics[0]?.message ?? "صياغة المصدر غير صالحة.");
  const stream = lexWithTrivia(source);
  const code = stream.filter((item): item is CodeLexeme => item.kind !== "comment" && item.kind !== "whitespace");
  const flow = parsed.ast.children.find((node): node is FlowAst => node.kind === "Flow")!;
  const statements = flow.children.filter(node => node.kind === "Assignment" || node.kind === "Return");
  const headerEnd = code.filter(item => item.span.start >= flow.span.start && item.span.end <= statements[0].span.start).at(-1)!.span.end;
  const closing = parsed.ast.syntax === "flow" ? code.at(-1)!.span.start : source.length + 1;
  const breaks = new Set<number>();
  const visit = (node: AstNode) => {
    if (["Import", "Flow", "Assignment", "Return", "PipeStage"].includes(node.kind)) breaks.add(node.span.start);
    node.children.forEach(visit);
  };
  visit(parsed.ast);
  const firstLf = source.indexOf("\n");
  const eol = firstLf > 0 && source[firstLf - 1] === "\r" ? "\r\n" : "\n";
  const pieces: string[] = [];
  let lineStart = true, afterComment = false, blank = false;
  let previous: CodeLexeme | undefined, onLine: CodeLexeme | undefined;
  const line = (count = 1) => {
    if (!pieces.length) return;
    let trailing = 0;
    for (let i = pieces.length - 1; i >= 0 && pieces[i] === eol; i--) trailing++;
    while (trailing++ < count) pieces.push(eol);
    lineStart = true;
    onLine = undefined;
  };
  const indent = (offset: number, pipe = false) => {
    const body = offset >= headerEnd && offset < closing ? parsed.ast!.syntax === "def" ? 4 : 2 : 0;
    return body * (pipe ? 2 : 1);
  };
  const start = (width: number) => {
    if (!lineStart) return;
    if (width) pieces.push(" ".repeat(width));
    lineStart = false;
  };
  for (const item of stream) {
    if (item.kind === "whitespace") {
      if ((item.text.match(/\n/g)?.length ?? 0) >= 2) blank = true;
      continue;
    }
    if (item.kind === "comment") {
      const inline = previous?.span.endLine === item.span.startLine;
      if (!inline || afterComment) line(blank ? 2 : 1);
      start(indent(item.span.start));
      if (inline && onLine) pieces.push(" ");
      pieces.push(item.text);
      afterComment = true;
      onLine = undefined;
    } else {
      if (afterComment) line(blank ? 2 : 1);
      const close = item.kind === "symbol" && item.value === "}";
      if (breaks.has(item.span.start) || close) line(blank ? 2 : 1);
      start(indent(item.span.start, item.kind === "symbol" && item.value === "|>"));
      const tightBefore = item.kind === "symbol" && [".", "(", ")", ":", ";"].includes(item.value);
      const tightAfter = onLine?.kind === "symbol" && [".", "("].includes(onLine.value);
      if (onLine && !tightBefore && !tightAfter) pieces.push(" ");
      pieces.push(item.text);
      previous = onLine = item;
      afterComment = false;
    }
    blank = false;
  }
  while (pieces.at(-1) === eol) pieces.pop();
  // Do not turn a bare CR at the end of an EOF comment into a line-ending byte.
  const last = stream.filter(item => item.kind !== "whitespace").at(-1);
  if (!(last?.kind === "comment" && last.text.endsWith("\r"))) pieces.push(eol);
  const formatted = pieces.join("");
  if (formatted.length > 32768) throw new ToolingError("FORMAT_SOURCE_LIMIT", "Formatted source exceeds the language limit");
  const checked = parse(formatted);
  if (!checked.program || JSON.stringify(invocationShape(checked.program)) !== JSON.stringify(invocationShape(parsed.program)) ||
      JSON.stringify(significant(lexWithTrivia(formatted))) !== JSON.stringify(significant(stream)))
    throw new ToolingError("FORMAT_CHANGED_MEANING", "Formatter semantic or comment preservation failed");
  return formatted;
}
