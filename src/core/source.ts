export interface SourceSpan {
  start: number;
  end: number;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
}
/** UTF-16 offsets, half-open ranges; lines and columns are one-based. */
export function sourceLocator(source: string) {
  const starts = [0];
  for (let i = 0; i < source.length; i++)
    if (source[i] === "\n") starts.push(i + 1);
  const point = (offset: number) => {
    let low = 0,
      high = starts.length;
    while (low + 1 < high) {
      const mid = (low + high) >>> 1;
      if (starts[mid] <= offset) low = mid;
      else high = mid;
    }
    return { line: low + 1, column: offset - starts[low] + 1 };
  };
  return {
    span(start: number, end: number): SourceSpan {
      const a = point(start),
        b = point(end);
      return {
        start,
        end,
        startLine: a.line,
        startColumn: a.column,
        endLine: b.line,
        endColumn: b.column,
      };
    },
    lineSpan(line: number): SourceSpan {
      const start = starts[Math.max(0, Math.min(line - 1, starts.length - 1))];
      return this.span(start, Math.min(start + 1, source.length));
    },
  };
}
export function cover(a: SourceSpan, b: SourceSpan): SourceSpan {
  return { ...a, end: b.end, endLine: b.endLine, endColumn: b.endColumn };
}
export class SyntaxFailure extends Error {
  constructor(
    message: string,
    public span: SourceSpan,
    public code = "SYNTAX",
  ) {
    super(message);
  }
}
