import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const output = "extensions/vscode/dist";
await mkdir(output, { recursive: true });
const results = await Promise.all([
  build({ entryPoints: ["extensions/vscode/extension.cjs"], outfile: `${output}/extension.cjs`, bundle: true, metafile: true, platform: "node", target: "node18", format: "cjs", external: ["vscode"], logLevel: "warning" }),
  build({ entryPoints: ["src/lsp/main.ts"], outfile: `${output}/server.cjs`, bundle: true, metafile: true, platform: "node", target: "node18", format: "cjs", logLevel: "warning" }),
]);
// Derive notices from actual bundled inputs, including distinct nested dependency versions.
const packages = new Set<string>();
for (const result of results) for (const input of Object.keys(result.metafile!.inputs)) {
  const parts = input.replaceAll("\\", "/").split("/"), index = parts.lastIndexOf("node_modules");
  if (index >= 0) packages.add(parts.slice(0, index + (parts[index + 1].startsWith("@") ? 3 : 2)).join("/"));
}
const notices: string[] = [];
for (const directory of [...packages].sort()) {
  const metadata = JSON.parse(await readFile(`${directory}/package.json`, "utf8"));
  let license: string | undefined;
  for (const file of ["License.txt", "LICENSE", "LICENSE.md", "LICENSE.txt"]) {
    try { license = await readFile(`${directory}/${file}`, "utf8"); break; } catch { /* Try the package's next conventional license filename. */ }
  }
  if (!license) throw new Error(`Missing bundled license: ${metadata.name}`);
  notices.push(`${metadata.name}@${metadata.version} (${metadata.license})\n${license}`);
}
await writeFile(`${output}/THIRD_PARTY_NOTICES.txt`, notices.join("\n\n---\n\n"));
console.log("Built local editor extension and stdio server; not installed or published.");
