import { lex } from "./lexer.ts";
import { parse } from "./parser.ts";
import { findComponent } from "./registry.ts";
export interface MemberSuggestion {
  label: string; input: string; output: string; version: string;
  start: number; end: number; text: string;
}
/** Bounded prefix recovery for member names only. Never produces executable AST. */
export function completeAt(source: string, offset: number): MemberSuggestion[] {
  if (source.length > 32768 || !Number.isInteger(offset) || offset < 0 || offset > source.length) return [];
  try {
    const prefix = source.slice(0, offset);
    const match = /([A-Za-z_][A-Za-z_0-9]*)\.([A-Za-z_0-9]*)$/.exec(prefix);
    if (!match) return [];
    const tokens = lex(prefix).filter(t => t.kind !== "eof");
    const aliasIndex = tokens.findIndex(t => t.span.start === match.index && t.kind === "identifier" && t.value === match[1]);
    if (aliasIndex < 0 || tokens[aliasIndex + 1]?.value !== ".") return [];
    const last = tokens[tokens.length - 1];
    if (last.span.end !== offset) return []; // Comments and strings are not completion contexts.
    const previous = tokens[aliasIndex - 1];
    if (!previous || !["=", "await", "|>"].includes(previous.value)) return [];
    if (previous.value === "await" && tokens[aliasIndex - 2]?.value !== "=") return [];
    // Recover only a complete import prefix. No arbitrary code interpretation.
    let cursor = 0, end = 0;
    while (tokens[cursor]?.kind === "identifier" && tokens[cursor]?.value === "use") {
      const chunk = tokens.slice(cursor, cursor + 5);
      if (chunk.length !== 5 || chunk[1].kind !== "identifier" || chunk[2].kind !== "string" || chunk[3].value !== "as" || chunk[3].kind !== "identifier" || chunk[4].kind !== "identifier") return [];
      cursor += 5;
      if (tokens[cursor]?.value === ";") cursor++;
      end = tokens[cursor - 1].span.end;
    }
    if (!["flow", "def"].includes(tokens[cursor]?.value) || tokens[cursor]?.kind !== "identifier") return [];
    const imports = parse(source.slice(0, end) + '\nflow completion(v: Order) { return v |> dummy.method }').program?.imports;
    if (!imports || imports.filter(i => i.alias === match[1]).length !== 1) return [];
    const item = imports.find(i => i.alias === match[1])!;
    const component = findComponent(item.language, item.component);
    if (!component || !component.method.startsWith(match[2])) return [];
    const start = offset - match[2].length;
    const suffix = /^[A-Za-z_0-9]*/.exec(source.slice(offset))![0];
    if (match[2] === component.method && !suffix) return [];
    return [{ label: component.method, input: component.input, output: component.output, version: component.version, start, end: offset + suffix.length, text: component.method }];
  } catch { return []; }
}
