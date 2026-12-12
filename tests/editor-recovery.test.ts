import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { recoverEditor, RECOVERY_LIMITS } from "../src/editor/recovery.ts";
import { parse } from "../src/core/parser.ts";
import { createToolingSnapshot } from "../src/core/tooling.ts";
import { run } from "../src/server/runner.ts";
const source = 'use typescript "numbers" as n;\nflow x(v: Order) {\n let first = n.prepare(v);\n let second = n.prepare(v);\n return first;\n}';
const broken = source.replace('n.prepare(v);', 'n.prepare(;').replace('let second =', 'let second');

test("editor recovers two independent statement errors with expected tokens and original positions", () => {
  const document = recoverEditor(broken);
  assert.equal(document.executable, false);
  assert.equal(document.complete, false);
  assert.deepEqual(document.diagnostics.map(d => [d.code, d.line, d.expected]), [
    ["EDITOR_EXPECTED_TOKEN", 3, ["identifier"]], ["EDITOR_EXPECTED_TOKEN", 4, ["="]],
  ]);
  assert.ok(document.regions.some(r => r.kind === "return" && r.status === "recognized"));
  assert.deepEqual(recoverEditor(broken.replaceAll('\n', '\r\n')).diagnostics.map(d => d.line), [3, 4]);
  const snapshot = createToolingSnapshot(broken);
  assert.equal(snapshot.analysis.program, null);
  assert.equal(snapshot.analysis.valid, false);
  assert.equal(snapshot.issues.length, 2);
  assert.equal(parse(broken).ast, null);
});
test("incomplete editor regions cannot authorize runner execution", async () => {
  const result = await run(broken, {customer: "test", amount: 10});
  assert.equal(result.status, "failed");
  assert.equal(result.trace.length, 0);
});
test("recovery synchronizes imports, malformed headers and def assignments", () => {
  const text = 'use typescript "numbers" n\nuse python "risk" as r\ndef x(v Order):\n    ready = n.prepare(v)\n    return ready';
  const document = recoverEditor(text);
  assert.equal(document.diagnostics.length, 2);
  assert.deepEqual(document.diagnostics.map(d => d.expected), [["as"], [":"]]);
  assert.ok(document.regions.some(r => r.kind === "assignment" && r.status === "recognized"));
});
test("valid syntax retains strict AST and invalid indentation or lexical text is not silently accepted", () => {
  assert.equal(recoverEditor(source).complete, true);
  for (const text of ['use typescript "unterminated\nflow x(', 'def x(v: Order):\n return v |> n.prepare']) {
    const document = recoverEditor(text);
    assert.equal(document.complete, false);
    assert.ok(document.diagnostics.length);
    assert.equal(createToolingSnapshot(text).analysis.program, null);
  }
});
test("deletions have bounded diagnostics and source ranges without hanging", () => {
  const started = performance.now();
  for (let i = 0; i < source.length; i++) {
    const text = source.slice(0, i) + source.slice(i + 1);
    const document = recoverEditor(text);
    assert.ok(document.diagnostics.length <= RECOVERY_LIMITS.diagnostics);
    for (const span of [...document.regions.map(r => r.span), ...document.diagnostics.flatMap(d => d.span ? [d.span] : [])]) {
      assert.ok(span.start >= 0 && span.end >= span.start && span.end <= text.length);
    }
  }
  assert.ok(performance.now() - started < 5000);
  assert.equal(recoverEditor('let = ;\n'.repeat(400)).limited, true);
  assert.equal(recoverEditor(';'.repeat(9000)).limited, true);
});
