import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { LANGUAGE_FEATURES, SUPPORTED_SOURCE_VERSIONS, sourceCompatibility } from "../src/core/language-policy.ts";
import { LANGUAGE_VERSION } from "../src/core/ast.ts";
import { compatibility } from "../src/core/tooling.ts";
test("CLI rejects a 0.2 output annotation when checking source against 0.1", () => {
  const result = spawnSync(process.execPath, ["--import", "tsx", "src/cli.ts", "compatibility", "examples/output-contract.nasq", "nasaq-language/0.1"], { encoding: "utf8" });
  assert.equal(result.status, 1, "Known target version is insufficient: this file uses a 0.2 feature");
  const report = JSON.parse(result.stdout).result;
  assert.equal(report.scope, "source-syntax-features");
  assert.equal(report.syntaxValid, true);
  assert.equal(report.semanticValidation, "not-performed");
  assert.equal(report.execution, "not-performed");
  assert.equal(report.issues[0].code, "UNSUPPORTED_SOURCE_FEATURE");
});
test("frozen version corpus classifies all supported syntax features and rejects invalid forms", () => {
  const cases = JSON.parse(readFileSync(new URL("./fixtures/source-version-cases.json", import.meta.url), "utf8"));
  const covered = new Set<string>();
  for (const item of cases) {
    const result = sourceCompatibility(item.source, item.target);
    assert.equal(result.compatible, item.compatible, item.id);
    assert.equal(result.syntaxValid, item.syntaxValid, item.id);
    assert.equal(result.minimumSourceVersion, item.minimumSourceVersion, item.id);
    for (const feature of result.features) covered.add(feature.id);
  }
  assert.deepEqual([...covered].sort(), LANGUAGE_FEATURES.map(feature => feature.id).sort());
  assert.equal(SUPPORTED_SOURCE_VERSIONS.at(-1), LANGUAGE_VERSION);
  for (const feature of LANGUAGE_FEATURES) assert.ok((SUPPORTED_SOURCE_VERSIONS as readonly string[]).includes(feature.since));
});
test("source compatibility does not mistake arrow text for an output contract and reports exact declaration spans", () => {
  const source = 'use typescript "numbers" as n\r\ndef x(v: Order) -> NumberValue:\r\n    return v |> n.prepare';
  const result = sourceCompatibility(source, "nasaq-language/0.1");
  const issue = result.issues.find(item => item.code === "UNSUPPORTED_SOURCE_FEATURE")!;
  assert.equal(source.slice(issue.span!.start, issue.span!.end), "NumberValue");
  assert.equal(issue.span!.startLine, 2);
  assert.equal(compatibility("nasaq-language/0.1").scope, "compiler-version-support");
  assert.equal(compatibility("nasaq-language/0.1").compatible, true);
});
test("legacy IR fixtures remain 0.1-compatible without rewriting their source", () => {
  const fixtures = JSON.parse(readFileSync(new URL("./fixtures/language-programs-v1.json", import.meta.url), "utf8"));
  for (const item of fixtures) {
    const result = sourceCompatibility(item.source, "nasaq-language/0.1");
    assert.equal(result.compatible, true, item.id);
    assert.equal(result.migration, "not-performed");
  }
});
test("oversized or incomplete source cannot receive a compatible result", () => {
  const large = sourceCompatibility("x".repeat(32769), "nasaq-language/0.2");
  assert.equal(large.compatible, false);
  assert.equal(large.minimumSourceVersion, null);
  assert.equal(large.issues[0].code, "SOURCE_LIMIT");
  for (const target of ["0.2", "latest", "nasaq-language/0.3"]) {
    assert.equal(sourceCompatibility('use typescript "numbers" as n\nflow x(v: Order) { return v |> n.prepare }', target).targetSupported, false);
  }
});
