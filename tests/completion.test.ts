import test from "node:test";
import assert from "node:assert/strict";
import { completeAt } from "../src/core/completion.ts";
const head = 'use typescript "numbers" as n;\n';
const flow = head + 'flow x(v: Order) { let r = n.';
test("incomplete flow, def and pipe receive only actual pinned members", () => {
  for (const source of [flow, head + 'def x(v: Order):\n    r = await n.pr', head + 'flow x(v: Order) { return v |> n.']) {
    const suggestion = completeAt(source, source.length);
    assert.equal(suggestion[0].label, "prepare");
    assert.equal(suggestion[0].version, "1.0.0");
    assert.equal(suggestion.length, 1);
  }
});
test("completion replaces whole member suffix at cursor and never adds a call", () => {
  const source = flow + "preZZ(v); return r }";
  const suggestion = completeAt(source, flow.length + 3)[0];
  assert.equal(source.slice(0, suggestion.start) + suggestion.text + source.slice(suggestion.end), flow + "prepare(v); return r }");
  assert.deepEqual(completeAt(flow + "prepare", flow.length + 7), []);
});
test("comments, strings, invalid imports, ambiguity and limits give no invented results", () => {
  for (const source of [flow.replace('"numbers"', '"missing"'), flow.replace('"numbers"', '"numbers@999"'), head + 'flow x(v: Order) { # n.', head + 'flow x(v: Order) { // n.', head + 'flow x(v: Order) { "n.', flow.replace('as n;', 'as n; use typescript "numbers" as n;'), flow + "wrong", head + 'flow x(v: Order) { n.', "x".repeat(32769)]) {
    assert.deepEqual(completeAt(source, source.length), [], source.slice(-80));
  }
  for (const offset of [-1, NaN, 0.5, flow.length + 1]) assert.deepEqual(completeAt(flow, offset), []);
});
