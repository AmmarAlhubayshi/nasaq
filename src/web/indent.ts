/** Indent selected lines without replacing their content; preserve LF/CRLF exactly. */
export function indentSource(source: string, start: number, end: number) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > source.length)
    throw new Error("Invalid editor selection");
  if (start === end) return { text: source.slice(0, start) + "    " + source.slice(end), start: start + 4, end: start + 4 };
  const first = start === 0 ? 0 : source.lastIndexOf("\n", start - 1) + 1;
  const last = source[end - 1] === "\n" ? end - 1 : end;
  const lines = source.slice(first, last).split("\n");
  return { text: source.slice(0, first) + lines.map(line => "    " + line).join("\n") + source.slice(last), start: start + 4, end: end + 4 * lines.length };
}
