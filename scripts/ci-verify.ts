import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { runtimeStates } from "../src/server/runtime.ts";
import { components } from "../src/core/registry.ts";
import { verifyAdapter } from "../src/server/conformance.ts";
import { browserSummary, requireColdAdapter, tapSummary } from "./ci-report.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const evidence = path.join(root, "ci-results");
const steps: Array<{ name: string; status: "passed" | "failed"; durationMs: number; counts?: unknown }> = [];
let phase = "preflight", started = performance.now();
function execute(args: string[], timeout = 300000) {
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", windowsHide: true, shell: false, timeout, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, CI: "true", DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1", GRAPHIFY_NO_AUTO_REFRESH: "1" } });
  if (result.error || result.status !== 0) throw new Error("Process failed, exceeded output limit, or timed out; reproduce this phase locally for details");
  return result.stdout;
}
function passed(counts?: unknown) {
  steps.push({ name: phase, status: "passed", durationMs: Math.round(performance.now() - started), ...(counts ? { counts } : {}) });
  console.log(`${phase}: passed`);
}
function next(name: string) { phase = name; started = performance.now(); }
try {
  if (process.argv.length !== 2) throw new Error("Usage: npm run ci:verify (no options)");
  const runtimes = await runtimeStates();
  if (runtimes.some(runtime => !runtime.available)) throw new Error("All seven registered runtime targets must be available in CI");
  passed({ runtimes: runtimes.length });
  // Deliberately first execution after build; no warmup or retry hides startup failures.
  for (const component of components) {
    next(`cold:${component.id}@${component.version}`);
    const result = await verifyAdapter(component);
    requireColdAdapter(result.passed, performance.now() - started);
    passed({ protocolChecks: 3 });
  }
  next("typecheck");
  execute(["node_modules/typescript/bin/tsc", "--noEmit"]);
  passed();
  next("unit");
  const files = readdirSync(path.join(root, "tests")).filter(name => name.endsWith(".test.ts")).sort().map(name => path.join("tests", name));
  passed(tapSummary(execute(["--import", "tsx", "--test", "--test-concurrency=2", "--test-reporter=tap", ...files])));
  next("intent-regression");
  const intent = JSON.parse(execute(["--import", "tsx", "scripts/evaluate-intent.ts"]));
  if (intent.passed !== true || !Number.isInteger(intent.cases) || intent.cases <= 0 || intent.correct !== intent.cases || intent.falseAcceptance !== 0)
    throw new Error("Intent regression failed");
  passed({ cases: intent.cases, correct: intent.correct });
  next("editor-artifact");
  execute(["--import", "tsx", "scripts/build-editor.ts"]);
  const editor = JSON.parse(execute(["--import", "tsx", "scripts/check-editor.ts"]));
  if (editor.passed !== true || editor.protocolChecks !== 3) throw new Error("Editor artifact protocol check failed");
  passed({ protocolChecks: editor.protocolChecks });
  next("browser-production");
  passed(browserSummary(JSON.parse(execute(["node_modules/@playwright/test/cli.js", "test", "--reporter=json"]))));
} catch (error) {
  steps.push({ name: phase, status: "failed", durationMs: Math.round(performance.now() - started) });
  console.error(`${phase}: ${error instanceof Error ? error.message : "verification failed"}`);
  process.exitCode = 1;
} finally {
  mkdirSync(evidence, { recursive: true });
  // Fixed metadata only: no request text, source snippets, environment dump, trace or worker data.
  const report = { schema: "nasaq-ci/1", node: process.version, platform: process.platform, passed: !process.exitCode, retries: 0, steps };
  writeFileSync(path.join(evidence, "summary.json"), JSON.stringify(report, null, 2) + "\n");
}
