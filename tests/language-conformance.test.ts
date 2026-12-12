import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { parse } from "../src/core/parser.ts";
import { validateAst } from "../src/core/ast.ts";
import { analyze } from "../src/core/analyze.ts";
const prefix =
  'use typescript "numbers" as n;\nuse javascript "adjust" as a;\n';
test("grammar alternatives retain comments, optional await/semicolon and def assignment rules", () => {
  const programs = [
    prefix +
      "flow x(v: Order) { let r = await n.prepare(v); return r |> a.apply; }",
    prefix +
      "def x(v: Order): # عربي\n    r = await n.prepare(v)\n    return r\n        |> a.apply",
    prefix +
      "def x(v: Order):\n    let = n.prepare(v)\n    return let |> a.apply",
  ];
  for (const source of programs) {
    const parsed = parse(source);
    assert.ok(parsed.ast, JSON.stringify(parsed.diagnostics));
    assert.equal(analyze(source).valid, true);
    assert.deepEqual(
      validateAst(JSON.parse(JSON.stringify(parsed.ast)), source),
      [],
    );
  }
});
test("invocation/import limits apply across both syntax forms and no new expressions are accepted", () => {
  const allowed =
    prefix +
    "flow x(v: Order) { return v |> n.prepare " +
    "|> a.apply ".repeat(23) +
    "}";
  assert.ok(parse(allowed).ast);
  assert.equal(parse(allowed.replace("}", "|> a.apply }")).ast, null);
  const imports = Array.from(
    { length: 16 },
    (_, i) => `use typescript "numbers" as n${i}`,
  ).join("\n");
  assert.ok(
    parse(imports + "\nflow x(v: Order) { return v |> n0.prepare }").ast,
  );
  assert.equal(
    parse(
      'use typescript "numbers" as extra\n' +
        imports +
        "\nflow x(v: Order) { return v |> n0.prepare }",
    ).ast,
    null,
  );
  for (const bad of [
    "return v |> a.apply(v)",
    "return (v |> a.apply)",
    "return 42",
    "return v + v",
    "if v return v",
  ])
    assert.equal(parse(prefix + "flow x(v: Order) { " + bad + " }").ast, null);
});
test("syntax AST does not assert component/type validity and integrity rejects altered spans", () => {
  const source =
    'use python "not-installed" as p\nflow x(v: Order) { return v |> p.unknown }';
  const parsed = parse(source);
  assert.ok(parsed.ast);
  assert.equal(analyze(source).valid, false);
  const altered = structuredClone(parsed.ast!);
  altered.children[0].span.end = source.length + 1;
  assert.ok(validateAst(altered, source).length);
});
test("CLI AST export is syntax-only and serializes an actual tree", () => {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "src/cli.ts", "ast", "examples/python-style.nasq"],
    { cwd: process.cwd(), encoding: "utf8", windowsHide: true, timeout: 10000 },
  );
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.execution, "not-performed");
  assert.equal(output.syntaxValid, true);
  assert.equal(output.ast.kind, "Program");
  assert.equal(output.languageVersion, "nasaq-language/0.2");
});
