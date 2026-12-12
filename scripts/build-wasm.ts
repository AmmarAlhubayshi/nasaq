import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolvePython } from "./environment.ts";
const root = process.cwd();
mkdirSync("native-build", { recursive: true });
const python = resolvePython(root, "ziglang");
if (!python) throw new Error("Python 3 with ziglang is unavailable. Review npm run doctor; no installation attempted.");
const result = spawnSync(
  python.command,
  [
    "-m",
    "ziglang",
    "cc",
    "-target",
    "wasm32-freestanding",
    "-nostdlib",
    "components/wasm/double.c",
    "-Wl,--no-entry",
    "-Wl,--export=double_value",
    "-Wl,--max-memory=1048576",
    "-Wl,--initial-memory=131072",
    "-Wl,-z,stack-size=65536",
    "-o",
    "native-build/double.wasm",
  ],
  {
    stdio: "inherit",
    windowsHide: true,
    timeout: 120000,
    env: python.env,
  },
);
process.exitCode = result.status ?? 1;
