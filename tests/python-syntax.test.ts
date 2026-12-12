import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/core/analyze.ts";
import { run } from "../src/server/runner.ts";
const source = `# A small Python-inspired form, not Python execution
use typescript "numbers@1.0.0" as numbers
use javascript "adjust@1.0.0" as adjust

def simple(order: Order):
    value = numbers.prepare(order)
    return value |> adjust.apply`;
test("Python-inspired def and assignments execute without braces or let", async () => {
  const result = await run(source, { customer: "سارة", amount: 120 });
  assert.equal(result.status, "passed", result.error);
  assert.deepEqual(result.output, { value: 130 });
  assert.deepEqual(
    result.analysis.steps.map((s) => s.line),
    [6, 7],
  );
});
test("indentation is explicit and never becomes arbitrary Python execution", () => {
  for (const text of [
    source.replace("    value", "  value"),
    source.replace("    value", "\tvalue"),
    source + '\nprint("danger")',
    source.replace("    value", "        value"),
    source.replace("    value = numbers.prepare(order)", "    import os"),
  ])
    assert.equal(analyze(text).valid, false);
});
