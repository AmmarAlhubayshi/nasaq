import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { probeCommand, resolvePython } from "./environment.ts";

export function diagnose(root: string, ai = false) {
  const checks: Array<{ id: string; required: boolean; ready: boolean; version?: string | null; detail: string }> = [];
  const nodeParts = process.versions.node.split(".").map(Number);
  checks.push({ id: "node", required: true, ready: nodeParts[0] > 24 || nodeParts[0] === 24 && nodeParts[1] >= 20, version: process.version, detail: "Node 24.20+ مطلوب؛ لم يُثبت شيء تلقائيًا." });
  checks.push({ id: "dependencies", required: true, ready: existsSync(path.join(root, "node_modules/tsx/package.json")) && existsSync(path.join(root, "node_modules/react/package.json")), detail: "فحص وجود فقط؛ استخدم npm ci يدويًا، ثم npm run check للتحقق الفعلي." });
  checks.push({ id: "lockfile", required: true, ready: existsSync(path.join(root, "package-lock.json")), detail: "وجود lockfile لا يثبت تطابق التثبيت أو قابليته للإعادة وحده." });
  const git = probeCommand("git", ["--version"], process.env, root);
  checks.push({ id: "git", required: false, ready: git.available, version: git.version, detail: "مطلوب لإدارة الإصدارات، لا لتشغيل المحرر." });
  const python = resolvePython(root);
  checks.push({ id: "python", required: false, ready: !!python, version: python?.version, detail: "مطلوب لمحولات Python؛ يجرب venv ثم PATH ولا يشغّل مكونات." });
  const graph = resolvePython(root, "graphify");
  checks.push({ id: "graphify", required: false, ready: !!graph, version: graph?.version, detail: "أداة تطوير اختيارية؛ الإصدار المعروض للمفسر، وليس لحزمة Graphify." });
  const zig = resolvePython(root, "ziglang");
  checks.push({ id: "ziglang", required: false, ready: !!zig, detail: "وجود وحدة Zig الاختيارية؛ لا يعني نجاح البناء." });
  for (const [id, commands] of [["c-compiler", ["clang", "gcc"]], ["cpp-compiler", ["clang++", "g++"]], ["dotnet", ["dotnet"]]] as const) {
    const result = commands.map(command => probeCommand(command, ["--version"], process.env, root)).find(result => result.available);
    checks.push({ id, required: false, ready: !!result, version: result?.version, detail: "أداة اختيارية؛ جرّب بناء المحول ثم conformance لإثبات التشغيل." });
  }
  for (const file of ["scale", "clamp", "double.wasm"]) {
    const name = file.endsWith(".wasm") ? file : file + (process.platform === "win32" ? ".exe" : "");
    checks.push({ id: `artifact:${file}`, required: false, ready: existsSync(path.join(root, "native-build", name)), detail: "وجود ملف فقط، وليس دليل صلاحية أو أمان تشغيله." });
  }
  if (ai) {
    const ollama = probeCommand("ollama", ["--version"], process.env, root);
    checks.push({ id: "ollama", required: false, ready: ollama.available, version: ollama.version, detail: "فحص CLI عند الطلب فقط؛ لا استدعاء نموذج أو تنزيله، ولا إثبات وجود النموذج." });
  }
  return { ready: checks.filter(c => c.required).every(c => c.ready), scope: "local-environment-presence-and-version-only", checks, execution: "version-and-module-discovery-probes-only", installed: false };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 1 && args[0] === "--ai")) { console.error("Usage: npm run doctor -- [--ai]"); process.exitCode = 2; }
  else {
    const report = diagnose(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), args.includes("--ai"));
    console.log(JSON.stringify(report, null, 2));
    if (!report.ready) process.exitCode = 1;
  }
}
