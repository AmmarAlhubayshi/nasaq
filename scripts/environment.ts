import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/** Setup-time only: bounded version probes, never shell commands or application workers. */
export function probeCommand(command: string, args: string[], env = process.env, cwd = process.cwd(), timeout = 2000) {
  const result = spawnSync(command, args, { cwd, env, windowsHide: true, shell: false, encoding: "utf8", timeout, maxBuffer: 65536 });
  return { available: !result.error && result.status === 0, version: result.status === 0 && !result.error ? result.stdout.trim().split(/\r?\n/)[0].slice(0, 160) : null };
}
export function pythonEnvironment(root: string) {
  const local = path.join(root, ".venv", "Lib", "site-packages");
  return { ...process.env, GRAPHIFY_NO_AUTO_REFRESH: "1", PYTHONDONTWRITEBYTECODE: "1",
    ...(process.platform === "win32" && existsSync(local) ? { PYTHONPATH: [local, process.env.PYTHONPATH].filter(Boolean).join(path.delimiter) } : {}) };
}
export function resolvePython(root: string, module?: "graphify" | "ziglang") {
  const local = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const commands = [...(existsSync(local) ? [local] : []), ...(process.platform === "win32" ? ["python", "python3"] : ["python3", "python"])];
  const env = pythonEnvironment(root);
  const code = "import sys,importlib.util; " + (module ? `sys.exit(1) if importlib.util.find_spec('${module}') is None else None; ` : "") + "print(sys.version.split()[0])";
  for (const command of commands) {
    const result = probeCommand(command, ["-c", code], env, root);
    if (result.available && /^3\./.test(result.version ?? "")) return { command, env, version: result.version! };
  }
  return null;
}
