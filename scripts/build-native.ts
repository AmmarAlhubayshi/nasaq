import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { probeCommand, resolvePython } from "./environment.ts";

const root = process.cwd();
const toolchain = process.env.NASAQ_NATIVE_TOOLCHAIN ?? "auto";
if (!["auto", "zig"].includes(toolchain)) throw new Error("Nasaq native toolchain must be auto or zig");
mkdirSync("native-build", { recursive: true });
const zig = resolvePython(root, "ziglang");
const probe = (names: string[]) =>
  names.find(
    (name) =>
      probeCommand(name, ["--version"]).available,
  );
for (const [id, extension] of [
  ["scale", "c"],
  ["clamp", "cpp"],
]) {
  const compiler = toolchain === "zig" ? undefined : probe(
    extension === "c" ? ["clang", "gcc"] : ["clang++", "g++"],
  );
  if (!compiler && !zig) {
    console.error(
      `No compiler for ${id}. Review npm run doctor and requirements-tools.txt; no installation attempted.`,
    );
    process.exitCode = 1;
    continue;
  }
  const source = path.join(root, "components/native", `${id}.${extension}`);
  const output = path.join(
    root,
    "native-build",
    `${id}${process.platform === "win32" ? ".exe" : ""}`,
  );
  const prefix = compiler
    ? []
    : ["-m", "ziglang", extension === "c" ? "cc" : "c++"];
  const flags =
    extension === "cpp"
      ? ["-std=c++17", "-fno-exceptions", "-fno-rtti"]
      : ["-std=c11"];
  const args = [...prefix, source, "-O2", ...flags, "-o", output];
  const result = spawnSync(compiler ?? zig!.command, args, {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
    timeout: 180_000,
    ...(zig ? { env: zig.env } : {}),
  });
  if (result.status !== 0) {
    console.error(`Build failed: ${id}`);
    process.exitCode = 1;
  } else
    console.log(`Built ${id} (${extension}) → ${path.relative(root, output)}`);
}
