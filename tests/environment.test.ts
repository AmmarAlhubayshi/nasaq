import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { probeCommand, resolvePython } from "../scripts/environment.ts";
import { diagnose } from "../scripts/doctor.ts";
test("bounded shell-free probe handles spaces, missing tools, errors, oversized output and timeout", () => {
  const root = mkdtempSync(path.join(tmpdir(), "nasaq env spaces "));
  const script = path.join(root, "version probe.cjs");
  writeFileSync(script, "console.log('tool 1.2.3')");
  assert.deepEqual(probeCommand(process.execPath, [script], process.env, root), { available: true, version: "tool 1.2.3" });
  assert.equal(probeCommand(path.join(root, "missing.exe"), []).available, false);
  assert.equal(probeCommand(process.execPath, ["-e", "process.exit(2)"]).available, false);
  assert.equal(probeCommand(process.execPath, ["-e", "console.log('x'.repeat(200000))"]).available, false);
  assert.equal(probeCommand(process.execPath, ["-e", "setInterval(()=>{},1000)"], process.env, root, 100).available, false);
});
test("Python resolver skips an unusable local interpreter and discovers modules without importing them", () => {
  const root = mkdtempSync(path.join(tmpdir(), "nasaq python spaces "));
  const folder = path.join(root, ".venv", process.platform === "win32" ? "Scripts" : "bin");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, process.platform === "win32" ? "python.exe" : "python"), "unusable interpreter");
  const python = resolvePython(root);
  assert.ok(python, "This integration test requires Python 3 on PATH");
  assert.notEqual(python.command, path.join(folder, process.platform === "win32" ? "python.exe" : "python"));
  if (process.platform === "win32") {
    const modules = path.join(root, ".venv/Lib/site-packages");
    mkdirSync(modules, { recursive: true });
    writeFileSync(path.join(modules, "graphify.py"), "raise RuntimeError('Discovery must not import this module')");
    assert.ok(resolvePython(root, "graphify"));
    assert.deepEqual(readdirSync(modules), ["graphify.py"]);
  }
});
test("doctor reports missing required setup and does not add project files or probe AI by default", () => {
  const root = mkdtempSync(path.join(tmpdir(), "nasaq empty environment "));
  const before = readdirSync(root);
  const report = diagnose(root);
  assert.equal(report.ready, false);
  assert.equal(report.checks.find(c => c.id === "dependencies")?.ready, false);
  assert.equal(report.checks.some(c => c.id === "ollama"), false);
  assert.equal(report.installed, false);
  assert.deepEqual(readdirSync(root), before);
  const invalid = spawnSync(process.execPath, ["--import", "tsx", "scripts/doctor.ts", "--install"], { encoding: "utf8" });
  assert.equal(invalid.status, 2);
});
