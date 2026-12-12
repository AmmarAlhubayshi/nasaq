import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolvePython } from "./environment.ts";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (process.argv.length !== 2) { console.error("Usage: npm run graph (local code-only extraction)"); process.exitCode = 2; }
else {
  const python = resolvePython(root, "graphify");
  if (!python) { console.error("Python 3 with project Graphify is unavailable. Review requirements-tools.txt and the environment guide; no installation was attempted."); process.exitCode = 1; }
  else {
    const result = spawnSync(python.command, [path.join(root, "scripts/knowledge_graph.py")], { cwd: root, env: python.env, stdio: "inherit", windowsHide: true, shell: false, timeout: 120000 });
    if (result.error) console.error("Code-only graph build could not finish within the process limits.");
    process.exitCode = result.error ? 1 : result.status ?? 1;
  }
}
