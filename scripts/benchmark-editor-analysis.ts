import { performance } from "node:perf_hooks";
import { examples } from "../src/core/examples.ts";
import { analyze } from "../src/core/analyze.ts";
import { createToolingSnapshot } from "../src/core/tooling.ts";
import { checkEditorInput } from "../src/editor/analysis.ts";
const records = [];
for (const size of [456, 8192, 28000]) {
  const base = examples[1].source;
  const source = base + (size > base.length ? "\n#" + "x".repeat(size - base.length - 2) : "");
  const snapshot = createToolingSnapshot(source);
  const input = { customer: "قياس", amount: 120 };
  const previous = () => analyze(source, input);
  const current = () => checkEditorInput(snapshot, input);
  for (let i = 0; i < 50; i++) { previous(); current(); }
  const before: number[] = [], after: number[] = [];
  const measure = (fn: () => unknown, values: number[]) => { const start = performance.now(); fn(); values.push(performance.now() - start); };
  for (let i = 0; i < 1000; i++) {
    if (i % 2) { measure(previous, before); measure(current, after); }
    else { measure(current, after); measure(previous, before); }
  }
  const stats = (values: number[]) => { values.sort((a, b) => a - b); return { p50Ms: values[500], p95Ms: values[950] }; };
  records.push({ sourceChars: source.length, previous: stats(before), inputOnly: stats(after) });
}
console.log(JSON.stringify({ scope: "Input-only edit computation, warm local benchmark; excludes worker startup, message cloning, rendering and user typing latency", samples: 1000, node: process.version, platform: process.platform, records }, null, 2));
