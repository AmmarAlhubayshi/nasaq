import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parse } from "../src/core/parser.ts";
import { lex } from "../src/core/lexer.ts";
import { validateAst } from "../src/core/ast.ts";
import { analyze } from "../src/core/analyze.ts";
const source =
  'use typescript "numbers@1.0.0" as numbers\r\n\r\ndef simple(order: Order):\r\n    value = numbers.prepare(order)\r\n    return value |> numbers.prepare';

test("all legacy programs lower to the pre-change representation", async () => {
  const fixtures = JSON.parse(
    await readFile(
      new URL("./fixtures/language-programs-v1.json", import.meta.url),
      "utf8",
    ),
  );
  for (const fixture of fixtures) {
    const result = parse(fixture.source);
    assert.deepEqual(result.program, fixture.program, fixture.id);
    assert.ok(result.ast);
    assert.deepEqual(validateAst(result.ast!, fixture.source), []);
  }
});
test("lexer and AST spans point into original CRLF and indented source", () => {
  const tokens = lex(source);
  for (const token of tokens)
    if (token.kind !== "eof")
      assert.equal(
        source.slice(token.span.start, token.span.end),
        token.kind === "string" ? '"' + token.value + '"' : token.value,
      );
  const result = parse(source);
  assert.ok(result.ast);
  assert.deepEqual(validateAst(result.ast!, source), []);
  const flow = result.ast!.children.find((n) => n.kind === "Flow")!;
  const assignment = flow.children.find((n) => n.kind === "Assignment")!;
  assert.equal(
    source.slice(assignment.span.start, assignment.span.end),
    "value = numbers.prepare(order)",
  );
  assert.equal(assignment.span.startLine, 4);
  assert.equal(assignment.span.startColumn, 5);
  assert.ok(
    analyze(source).diagnostics.some(
      (d) => d.code === "TYPE_MISMATCH" && d.span?.startLine === 5,
    ),
  );
});
test("invalid syntax has a precise range and no misleading partial AST", () => {
  for (const value of [
    '"use" typescript "numbers" as n\nflow x(a: Order) { let b=n.prepare(a) return b }',
    source.replace("    value", "value"),
    source.replace("numbers.prepare(order)", "numbers.prepare(order, order)"),
  ]) {
    const result = parse(value);
    assert.equal(result.program, null);
    assert.equal(result.ast, null);
    assert.ok(result.diagnostics[0].span);
    assert.equal(result.diagnostics[0].category, "syntax");
  }
});
test("bounded deterministic mutations never throw or yield out-of-source AST ranges", () => {
  let seed = 7321;
  for (let i = 0; i < 500; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const at = seed % source.length;
    const text = source.slice(0, at) + source.slice(at + 1);
    const result = parse(text);
    if (result.ast) assert.deepEqual(validateAst(result.ast, text), []);
    else assert.ok(result.diagnostics.length);
  }
  assert.equal(parse("x".repeat(32769)).diagnostics[0].code, "SOURCE_LIMIT");
});
