/** Lower a deliberately small indentation syntax into the existing flow grammar.
 * Preserves source line numbers and never invokes Python or eval. */
export function lowerPythonForm(source: string): string {
  const lines = source.split("\n");
  const index = lines.findIndex((line) => /^\s*def\b/.test(line));
  if (index < 0) return source;
  const fail = (line: number): never => {
    throw Object.assign(
      new Error(
        "صياغة def تتطلب تعريفًا واحدًا، وأربع مسافات للجسم، دون tabs أو عبارات خارج التعريف.",
      ),
      { line },
    );
  };
  const header =
    /^def\s+([A-Za-z_]\w*)\s*\(\s*([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)\s*\)\s*(?:->\s*[A-Za-z_]\w*\s*)?:\s*(?:#.*)?$/.exec(
      lines[index].trimEnd(),
    );
  if (!header) fail(index + 1);
  const [, name, parameter, type] = header!;
  lines[index] = `flow ${name}(${parameter}: ${type}) {`;
  for (let i = index + 1; i < lines.length; i++) {
    const line = lines[i].replace(/\r$/, "");
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const content = line.trimStart();
    const indent = line.slice(0, line.length - content.length);
    if (
      indent !== "    " &&
      !(indent === "        " && content.startsWith("|>"))
    )
      fail(i + 1);
    lines[i] = /^[A-Za-z_]\w*\s*=/.test(content) ? `let ${content}` : content;
  }
  return lines.join("\n") + "\n}";
}
