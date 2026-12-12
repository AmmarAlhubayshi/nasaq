import test from "node:test";
import assert from "node:assert/strict";
import { formatSource } from "../src/core/tooling.ts";
import { lexWithTrivia } from "../src/core/lexer.ts";
import { parse } from "../src/core/parser.ts";
test("formatter lays out flow statements and pipelines with consistent indentation", () => {
  const source = 'use typescript "numbers" as n; flow x(v:Order)->NumberValue{let r=n.prepare(v);return r |> n.prepare;}';
  assert.equal(formatSource(source), 'use typescript "numbers" as n;\nflow x(v: Order) -> NumberValue {\n  let r = n.prepare(v);\n  return r\n    |> n.prepare;\n}\n');
});
test("lossless lexemes preserve raw comments, quoted punctuation and line endings", () => {
  for (const source of ['# العربية // ->  \nuse typescript "numbers" as n; flow x(v: Order) { return v |> n.prepare; } // tail\r', 'use typescript "numbers" as n;\r\n# note  \r\nflow x(v: Order) { return v |> n.prepare; }']) {
    assert.equal(lexWithTrivia(source).map(item => item.text).join(""), source);
    const formatted = formatSource(source);
    const inventory = (text: string) => lexWithTrivia(text).filter(item => item.kind !== "whitespace").map(item => [item.kind, item.text]);
    assert.deepEqual(inventory(formatted), inventory(source));
    assert.equal(formatSource(formatted), formatted);
  }
});
test("def headers and comments inside expressions survive structural formatting", () => {
  const source = 'use typescript "numbers" as n\ndef x(v: Order): # header\n    return v\n        |> # stage\n    n.prepare\n# end';
  assert.ok(parse(source).program);
  const formatted = formatSource(source);
  assert.ok(parse(formatted).program);
  assert.ok(formatted.includes('        |> # stage\n    n.prepare'));
  assert.equal(formatSource(formatted), formatted);
});
test("formatter refuses invalid syntax and expansion beyond the source budget", () => {
  assert.throws(() => formatSource("flow broken"), { code: "INVALID_SYNTAX" });
  const body = '\nuse typescript "numbers" as n;flow x(v:Order){return v|>n.prepare;}';
  const source = '#'+ 'x'.repeat(32768 - body.length - 1) + body;
  assert.ok(parse(source).program);
  assert.throws(() => formatSource(source), { code: "FORMAT_SOURCE_LIMIT" });
});
