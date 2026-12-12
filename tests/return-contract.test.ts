import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/core/analyze.ts";
import { parse } from "../src/core/parser.ts";
import { validateAst } from "../src/core/ast.ts";
import { formatSource, renameVariable } from "../src/core/tooling.ts";
import { run } from "../src/server/runner.ts";
const prefix = 'use typescript "numbers" as n\n';
const flow = prefix + 'flow prepare(order: Order) -> NumberValue {\n let result = n.prepare(order)\n return result\n}';
const def = prefix + 'def prepare(order: Order) -> NumberValue: # output\n    result = n.prepare(order)\n    return result';
test("optional output annotations work in both forms and retain original source spans", () => {
  for (const source of [flow, def, def.replaceAll("\n", "\r\n")]) {
    const result = parse(source);
    assert.ok(result.ast, JSON.stringify(result.diagnostics));
    assert.deepEqual(validateAst(result.ast!, source), []);
    assert.equal(analyze(source).valid, true);
    assert.equal(result.program?.declaredOutputType, "NumberValue");
  }
});
test("output mismatch and unknown contracts are errors on the declared name", () => {
  for (const type of ["Receipt", "Unknown", "constructor"]) {
    const source = flow.replace("-> NumberValue", `-> ${type}`);
    const result = analyze(source);
    assert.equal(result.valid, false);
    const issue = result.diagnostics.find(d => d.code === (type === "Receipt" ? "RETURN_TYPE_MISMATCH" : "UNKNOWN_TYPE"))!;
    assert.ok(issue);
    assert.equal(source.slice(issue.span!.start, issue.span!.end), type);
    assert.equal(issue.category, "type");
  }
});
test("format, rename and bounded pipelines preserve annotations", () => {
  assert.equal(analyze(formatSource(def)).valid, true);
  const renamed = renameVariable(flow, flow.indexOf("order:"), "input");
  assert.ok(renamed.text.includes("-> NumberValue"));
  assert.equal(analyze(renamed.text).outputType, "NumberValue");
  assert.equal(analyze(prefix + 'flow x(v: Order) -> NumberValue { return v |> n.prepare }').valid, true);
  for (const annotation of ["->", "-> 3", "-> NumberValue -> Receipt", "- > NumberValue"]) {
    assert.equal(parse(flow.replace("-> NumberValue", annotation)).program, null);
  }
});
test("mismatched declared output cannot start execution", async () => {
  const result = await run(flow.replace("-> NumberValue", "-> Receipt"), {});
  assert.notEqual(result.status, "passed");
  assert.equal(result.trace.length, 0);
});
test("matching contracts execute in both forms and validate real outputs", async () => {
  for (const source of [flow, def]) {
    const result = await run(source, { customer: "نسق", amount: 42 });
    assert.equal(result.status, "passed");
    assert.equal(result.trace.length, 1);
    assert.equal(result.trace[0].outputType, "NumberValue");
  }
});
