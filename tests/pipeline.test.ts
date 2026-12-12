import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/core/analyze.ts";
import { parse } from "../src/core/parser.ts";
import { run } from "../src/server/runner.ts";

const prefix =
  'use typescript "numbers" as numbers\nuse javascript "adjust" as adjust\n';
const pipeline =
  prefix +
  `flow easy(order: Order) {
  return order
    |> numbers.prepare
    |> adjust.apply
}`;

test("pipeline forwards each result through existing contracts with accurate source lines", () => {
  const result = analyze(pipeline, { customer: "سارة", amount: 120 });
  assert.equal(result.valid, true);
  assert.deepEqual(
    result.steps.map((s) => [s.alias, s.method, s.line]),
    [
      ["numbers", "prepare", 5],
      ["adjust", "apply", 6],
    ],
  );
  assert.equal(result.steps[1].argument, result.steps[0].variable);
  assert.equal(result.outputType, "NumberValue");
});
test("pipeline execution equals explicit bindings and preserves Arabic inputs", async () => {
  const explicit =
    prefix +
    "flow easy(order: Order) { let first = numbers.prepare(order) let result = adjust.apply(first) return result }";
  const input = { customer: "سارة", amount: 120 };
  const result = await run(pipeline, input);
  assert.equal(result.status, "passed");
  assert.deepEqual(result.output, (await run(explicit, input)).output);
  assert.deepEqual(
    result.trace.map((s) => s.language),
    ["typescript", "javascript"],
  );
});
test("pipeline rejects type mismatches, unknown methods, expressions and more than 24 total steps", () => {
  const invalid = analyze(
    'use python "risk" as risk\nflow bad(order: Order) { return order |> risk.assess }',
  );
  assert.ok(invalid.diagnostics.some((d) => d.code === "TYPE_MISMATCH"));
  assert.ok(
    analyze(
      pipeline.replace("adjust.apply", "adjust.execute"),
    ).diagnostics.some((d) => d.code === "UNKNOWN_METHOD"),
  );
  for (const suffix of [
    "|> adjust.apply(order)",
    "|> process.exit",
    "| adjust.apply",
    "|>",
    "|> adjust.apply; |> adjust.apply",
  ]) {
    assert.equal(
      analyze(prefix + `flow bad(order: Order) { return order ${suffix} }`)
        .valid,
      false,
    );
  }
  assert.equal(
    parse(
      prefix +
        `flow big(order: Order) { return order ${"|> numbers.prepare ".repeat(25)} }`,
    ).program,
    null,
  );
});
test("pipeline generated bindings cannot collide with declared identifiers", () => {
  const result = analyze(
    prefix +
      "flow names(order: Order) { let __nasaq_pipe_0 = numbers.prepare(order) return __nasaq_pipe_0 |> adjust.apply }",
  );
  assert.equal(result.valid, true);
  assert.notEqual(
    result.program!.steps[0].variable,
    result.program!.steps[1].variable,
  );
});
