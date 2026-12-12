import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { formatSource, variableSymbols, symbolAt, renameVariable, lintSource, completeMembers, hoverAt, compatibility, applyEdits } from "../src/core/tooling.ts";
import { parse } from "../src/core/parser.ts";
import { analyze } from "../src/core/analyze.ts";
import type { Program } from "../src/core/types.ts";
const executable = (program: Program) => ({ ...program, imports: program.imports.map(({ line, ...item }) => item), steps: program.steps.map(({ line, ...item }) => item) });
const prefix = 'use typescript "numbers" as n;\n';
const source = prefix + 'flow x(v: Order) {\n let r= n.prepare( v ); # r v untouched\n return r;\n}';
test("formatter preserves comments, strings, semantics and is idempotent", () => {
  for (const text of [source, source.replaceAll("\n", "\r\n"), prefix + 'def x(v: Order): # header\n    r= n.prepare( v )\n    return r', prefix + 'flow x(v: Order) { return v\n |> n.prepare }']) {
    const formatted = formatSource(text);
    assert.equal(formatSource(formatted), formatted);
    assert.deepEqual(executable(parse(formatted).program!), executable(parse(text).program!));
    assert.equal(formatted.includes('"numbers"'), true);
    if (text.includes("# r v untouched")) assert.ok(formatted.includes("# r v untouched"));
    if (text.includes("\r\n")) assert.ok(formatted.includes("\r\n"));
  }
  assert.throws(() => formatSource("bad input"));
});
test("symbols bind variable uses and exclude comments and alias/method names", () => {
  const symbols = variableSymbols(source);
  assert.deepEqual(symbols.map(s => [s.name, s.references.length]), [["v", 1], ["r", 1]]);
  assert.equal(source.slice(symbols[1].definition.start, symbols[1].definition.end), "r");
  assert.equal(symbolAt(source, source.lastIndexOf("r;"))?.name, "r");
  assert.equal(symbolAt(source, source.indexOf("#") + 2), null);
  assert.equal(symbolAt(source, -1), null);
  assert.equal(symbolAt(source, source.length), null);
});
test("rename edits only the bound variable, validates names and preserves comments", () => {
  const renamed = renameVariable(source, source.lastIndexOf("r;"), "prepared");
  assert.ok(renamed.text.includes("let prepared="));
  assert.ok(renamed.text.includes("return prepared;"));
  assert.ok(renamed.text.includes("# r v untouched"));
  assert.equal(renamed.edits.length, 2);
  for (const name of ["v", "n", "return", "a.b", "await", ""]) assert.throws(() => renameVariable(source, source.lastIndexOf("r;"), name));
  assert.throws(() => renameVariable(source.replace("Order", "Unknown"), source.lastIndexOf("r;"), "z"));
  const contextual = prefix + 'def x(v: Order):\n    let = n.prepare(v)\n    return let';
  assert.ok(renameVariable(contextual, contextual.lastIndexOf("let"), "ready").text.includes("ready ="));
});
test("lint adds unused variable diagnostics without hiding semantic errors", () => {
  const unused = prefix + 'flow x(v: Order) { let r = n.prepare(v); return v; }';
  assert.ok(lintSource(unused).some(d => d.code === "UNUSED_VARIABLE"));
  assert.ok(lintSource(source.replace("Order", "Unknown")).some(d => d.severity === "error"));
});
test("completion and hover come from actual registry and bindings", () => {
  assert.equal(completeMembers(source, "n")[0].label, "prepare");
  assert.deepEqual(completeMembers(source, "missing"), []);
  assert.equal(hoverAt(source, source.lastIndexOf("r;"))?.kind, "variable");
  const hover = hoverAt(source, source.indexOf("v: Order"));
  assert.equal(hover?.kind === "variable" ? hover.type : null, "Order");
  assert.equal(hoverAt(source, source.indexOf("n.prepare"))?.kind, "component");
  assert.equal(compatibility("nasaq-language/0.1").compatible, true);
  assert.equal(compatibility("nasaq-language/999").compatible, false);
});
test("rename every variable in legacy corpus then recheck bindings", () => {
  const fixtures = JSON.parse(readFileSync(new URL("./fixtures/language-programs-v1.json", import.meta.url), "utf8"));
  for (const fixture of fixtures) {
    for (const symbol of variableSymbols(fixture.source)) {
      if (!analyze(fixture.source).valid) {
        assert.throws(() => renameVariable(fixture.source, symbol.definition.start, `renamed_${symbol.name}`));
        continue;
      }
      const renamed = renameVariable(fixture.source, symbol.definition.start, `renamed_${symbol.name}`);
      const actual = variableSymbols(renamed.text).find(s => s.name === `renamed_${symbol.name}`)!;
      assert.equal(actual.references.length, symbol.references.length);
      assert.equal(renamed.edits.length, symbol.references.length + 1);
    }
  }
});
test("edits reject overlaps and invalid ranges", () => {
  assert.throws(() => applyEdits("abc", [{ start: 0, end: 2, text: "" }, { start: 1, end: 3, text: "" }]));
  assert.throws(() => applyEdits("abc", [{ start: -1, end: 0, text: "" }]));
});
test("legacy corpus formats without changing meaning", () => {
  const fixtures = JSON.parse(readFileSync(new URL("./fixtures/language-programs-v1.json", import.meta.url), "utf8"));
  for (const fixture of fixtures) {
    const formatted = formatSource(fixture.source);
    assert.deepEqual(executable(parse(formatted).program!), executable(fixture.program));
    const before = analyze(fixture.source), after = analyze(formatted);
    assert.equal(after.valid, before.valid);
    assert.equal(after.outputType, before.outputType);
    const diagnostics = (value: typeof before) => value.diagnostics.map(({ line, span, ...item }) => item);
    assert.deepEqual(diagnostics(after), diagnostics(before));
  }
});
test("CLI tooling executes without runtime and rejects invalid options", () => {
  const file = "tests/fixtures/tooling.nasq";
  const invoke = (...args: string[]) => spawnSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...args], { encoding: "utf8" });
  const symbols = invoke("symbols", file);
  assert.equal(symbols.status, 0, symbols.stderr);
  assert.equal(JSON.parse(symbols.stdout).execution, "not-performed");
  const fixture = readFileSync(file, "utf8");
  const offset = String(fixture.lastIndexOf("r;"));
  for (const args of [["definition", file, offset], ["references", file, offset], ["rename", file, offset, "ready"], ["complete", file, "n"], ["hover", file, offset], ["lint", file], ["compatibility", file, "nasaq-language/0.1"]]) {
    const actual = invoke(...args);
    assert.equal(actual.status, 0, `${args[0]}: ${actual.stderr}`);
    assert.equal(JSON.parse(actual.stdout).execution, "not-performed");
  }
  assert.equal(invoke("format", file, "--check").status, 1);
  assert.equal(invoke("format", file, "--write").status, 1);
  assert.equal(invoke("hover", file, "NaN").status, 1);
  assert.equal(invoke("compatibility", file, "nasaq-language/999").status, 1);
});
