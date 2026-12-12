import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { browserSummary, requireColdAdapter, tapSummary } from "../scripts/ci-report.ts";
import { components } from "../src/core/registry.ts";
import { verifyAdapter } from "../src/server/conformance.ts";
test("CI rejects real failing or skipped TAP tests instead of counting a partial pass", () => {
  const root = mkdtempSync(path.join(tmpdir(), "nasaq ci gate "));
  const run = (body: string) => {
    const file = path.join(root, "gate.test.cjs");
    writeFileSync(file, `const test = require('node:test'); const assert = require('node:assert/strict'); ${body}`);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], { encoding: "utf8", env });
  };
  const pass = run("test('contract', () => assert.equal(1, 1));");
  assert.equal(pass.status, 0);
  assert.equal(tapSummary(pass.stdout).passed, 1);
  const fail = run("test('contract', () => assert.equal(1, 2));");
  assert.notEqual(fail.status, 0);
  assert.throws(() => tapSummary(fail.stdout));
  const skip = run("test.skip('contract', () => {});");
  assert.equal(skip.status, 0);
  assert.throws(() => tapSummary(skip.stdout));
});
test("CI rejects flaky, missing or skipped browser summaries", () => {
  assert.equal(browserSummary({ stats: { expected: 28, unexpected: 0, flaky: 0, skipped: 0 } }).passed, 28);
  for (const field of ["unexpected", "flaky", "skipped"]) assert.throws(() => browserSummary({ stats: { expected: 28, unexpected: 0, flaky: 0, skipped: 0, [field]: 1 } }));
  assert.throws(() => browserSummary({}));
  assert.throws(() => tapSummary("not TAP"));
});
test("cold adapter check preserves the flow deadline and rejects protocol failure", async () => {
  requireColdAdapter(true, 500);
  assert.throws(() => requireColdAdapter(false, 500));
  assert.throws(() => requireColdAdapter(true, 15001));
  assert.throws(() => requireColdAdapter(true, NaN));
  const component = components.find(item => item.id === "numbers")!;
  const incompatible = await verifyAdapter({ ...component, version: "999.0.0" });
  assert.equal(incompatible.passed, false);
  assert.throws(() => requireColdAdapter(incompatible.passed, 100));
});
