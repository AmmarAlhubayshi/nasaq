import test from "node:test";
import assert from "node:assert/strict";
import { examples } from "../src/core/examples.ts";
import { analyze, analyzeWithSyntax } from "../src/core/analyze.ts";
import { completeMembers, createToolingSnapshot, hoverAt, lintSource, variableSymbols } from "../src/core/tooling.ts";
test("shared snapshot preserves symbols, lint, member contracts and inferred types", () => {
  for (const example of examples) {
    const snapshot = createToolingSnapshot(example.source);
    assert.equal(snapshot.error, "");
    assert.deepEqual(snapshot.symbols, variableSymbols(example.source));
    assert.deepEqual(snapshot.issues, lintSource(example.source));
    const { parsed, analysis } = analyzeWithSyntax(example.source);
    assert.deepEqual(analysis, analyze(example.source));
    for (const item of parsed.program!.imports) {
      assert.deepEqual(snapshot.members.filter(m => m.alias === item.alias).map(({ alias, ...member }) => member), completeMembers(example.source, item.alias));
    }
    for (const symbol of snapshot.symbols) {
      const hover = hoverAt(example.source, symbol.definition.start);
      assert.equal(snapshot.types.get(symbol.name) ?? null, hover?.kind === "variable" ? hover.type : null);
    }
  }
});
test("invalid syntax is a bounded diagnostic snapshot, not a thrown error or stale symbols", () => {
  for (const source of ["", "flow", "x".repeat(32769), 'use typescript "numbers" as n\nflow x(v: Order) { return v |> n.']) {
    const snapshot = createToolingSnapshot(source);
    assert.ok(snapshot.error);
    assert.deepEqual(snapshot.symbols, []);
    assert.deepEqual(snapshot.members, []);
    assert.equal(snapshot.types.size, 0);
    assert.ok(snapshot.issues.some(d => d.severity === "error"));
  }
});
test("snapshots do not share mutable state or keep inferred types after source errors", () => {
  const source = 'use typescript "numbers" as n\nflow x(v: Order) -> NumberValue { return v |> n.prepare }';
  const valid = createToolingSnapshot(source);
  assert.equal(valid.types.get("v"), "Order");
  const invalid = createToolingSnapshot(source.replace("-> NumberValue", "-> Receipt"));
  assert.equal(invalid.types.size, 0);
  assert.ok(invalid.issues.some(d => d.code === "RETURN_TYPE_MISMATCH"));
  valid.symbols.length = 0;
  valid.types.clear();
  assert.equal(createToolingSnapshot(source).symbols.length, 1);
  assert.equal(createToolingSnapshot(source).types.get("v"), "Order");
});
