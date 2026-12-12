import { sourceLocator, SyntaxFailure, type SourceSpan } from "./source.ts";
export interface Token {
  value: string;
  kind: "identifier" | "string" | "symbol" | "eof";
  span: SourceSpan;
}
export type CodeLexeme = Omit<Token, "kind"> & { kind: "identifier" | "string" | "symbol"; text: string };
export type Lexeme = CodeLexeme | { kind: "comment"; text: string; span: SourceSpan } | { kind: "whitespace"; text: string; span: SourceSpan };
/** Lossless source inventory, sharing the ordinary lexer rather than re-lexing strings independently. */
export function lexWithTrivia(source: string): Lexeme[] {
  const tokens = lex(source), locate = sourceLocator(source), result: Lexeme[] = [];
  let offset = 0;
  const gap = (end: number) => {
    while (offset < end) {
      const start = offset;
      if (source[offset] === "#" || source.startsWith("//", offset)) {
        while (offset < end && source[offset] !== "\n") offset++;
        if (source[offset] === "\n" && source[offset - 1] === "\r") offset--;
        result.push({ kind: "comment", text: source.slice(start, offset), span: locate.span(start, offset) });
      } else {
        while (offset < end && /\s/.test(source[offset])) offset++;
        if (offset === start) throw new SyntaxFailure("تعذّر تصنيف جزء من المصدر للتنسيق.", locate.span(start, start + 1));
        result.push({ kind: "whitespace", text: source.slice(start, offset), span: locate.span(start, offset) });
      }
    }
  };
  for (const token of tokens) {
    gap(token.span.start);
    if (token.kind === "eof") break;
    result.push({ ...token, kind: token.kind, text: source.slice(token.span.start, token.span.end) });
    offset = token.span.end;
  }
  return result;
}
export function lex(source: string): Token[] {
  if (source.length > 32768)
    throw new SyntaxFailure(
      "الحد الأقصى للمصدر 32 كيلوحرف.",
      sourceLocator(source.slice(0, 32769)).span(32768, 32769),
      "SOURCE_LIMIT",
    );
  const locate = sourceLocator(source),
    tokens: Token[] = [];
  let offset = 0;
  const fail = (
    message: string,
    start = offset,
    end = Math.min(offset + 1, source.length),
  ): never => {
    throw new SyntaxFailure(message, locate.span(start, end));
  };
  const add = (kind: Token["kind"], value: string, start: number) =>
    tokens.push({ kind, value, span: locate.span(start, offset) });
  while (offset < source.length) {
    const char = source[offset];
    if (/\s/.test(char)) {
      offset++;
      continue;
    }
    if (source.startsWith("//", offset) || char === "#") {
      while (offset < source.length && source[offset] !== "\n") offset++;
      continue;
    }
    const start = offset;
    if (char === '"') {
      let text = "";
      offset++;
      while (offset < source.length && source[offset] !== '"') {
        if (source[offset] === "\n" || source[offset] === "\\")
          fail("النصوص لا تدعم سطرًا جديدًا أو محارف هروب.");
        text += source[offset++];
      }
      if (source[offset] !== '"')
        fail(
          "علامة اقتباس غير مغلقة.",
          start,
          Math.min(start + 1, source.length),
        );
      offset++;
      add("string", text, start);
    } else {
      const identifier = /^[A-Za-z_][A-Za-z_0-9]*/.exec(source.slice(offset));
      if (identifier) {
        offset += identifier[0].length;
        add("identifier", identifier[0], start);
      } else if (source.startsWith("->", offset)) {
        offset += 2;
        add("symbol", "->", start);
      } else if (source.startsWith("|>", offset)) {
        offset += 2;
        add("symbol", "|>", start);
      } else if ("{}():=.;".includes(char)) {
        offset++;
        add("symbol", char, start);
      } else fail(`محرف غير متوقع: ${char}`);
    }
  }
  tokens.push({
    value: "<end>",
    kind: "eof",
    span: locate.span(offset, offset),
  });
  return tokens;
}
