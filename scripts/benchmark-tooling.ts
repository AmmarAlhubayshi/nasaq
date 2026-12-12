import { performance } from "node:perf_hooks";
import { examples } from "../src/core/examples.ts";
import { parse } from "../src/core/parser.ts";
import { completeMembers, createToolingSnapshot, hoverAt, lintSource, variableSymbols } from "../src/core/tooling.ts";
const source = examples[1].source;
// Reconstructs the previous panel's read path, without React or browser layout.
function previous() {
  const parsed = parse(source);
  const symbols = variableSymbols(source);
  lintSource(source);
  hoverAt(source, symbols[0].definition.start);
  for (const item of parsed.program!.imports) completeMembers(source, item.alias);
}
function current() { createToolingSnapshot(source); }
for (let i = 0; i < 100; i++) { previous(); current(); }
const before: number[] = [], after: number[] = [];
const measure = (fn: () => void, samples: number[]) => { const start = performance.now(); fn(); samples.push(performance.now() - start); };
for (let i = 0; i < 1000; i++) {
  if (i % 2) { measure(current, after); measure(previous, before); }
  else { measure(previous, before); measure(current, after); }
}
function stats(values: number[]) {
  values.sort((a, b) => a - b);
  return { p50Ms: values[500], p95Ms: values[950], meanMs: values.reduce((a, b) => a + b) / values.length };
}
console.log(JSON.stringify({ scope: "Five-import panel read path only; warm local microbenchmark, not end-to-end UI latency", node: process.version, platform: process.platform, chars: source.length, samples: 1000, previous: stats(before), snapshot: stats(after) }, null, 2));
