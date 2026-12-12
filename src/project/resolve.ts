import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { components, findComponent, schemas } from "../core/registry.ts";
import { sourceCompatibility } from "../core/language-policy.ts";
import { analyze } from "../core/analyze.ts";
import type { Component } from "../core/types.ts";

interface ProjectManifest { format: "nasaq-project/1"; languageVersion: string; entry: string; files: string[]; components: Array<{ id: string; language: Component["language"]; version: string }> }
export class ProjectError extends Error { constructor(public code: string) { super(code); } }
const fail = (code: string): never => { throw new ProjectError(code); };
const hash = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
function canonical(value: unknown, depth = 0): string {
  if (depth > 16) fail("PROJECT_OBJECT_DEPTH");
  if (Array.isArray(value)) return `[${value.map(item => canonical(item, depth + 1)).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key], depth + 1)}`).join(",")}}`;
  return JSON.stringify(value);
}
function relativeName(name: unknown): asserts name is string {
  if (typeof name !== "string" || name.length > 200 || name.split("/").some(segment => !/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(segment) || /[. ]$/.test(segment) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment))) fail("UNSAFE_PROJECT_PATH");
}
async function rootPath(directory: string) {
  const root = path.resolve(directory), info = await lstat(root);
  if (!info.isDirectory() || info.isSymbolicLink() || (await realpath(root)).toLowerCase() !== root.toLowerCase()) fail("UNSAFE_PROJECT_ROOT");
  return root;
}
async function safeFile(root: string, name: string, max = 131072) {
  relativeName(name);
  let target = root;
  for (const segment of name.split("/")) {
    target = path.join(target, segment);
    if ((await lstat(target)).isSymbolicLink()) fail("PROJECT_LINK_REJECTED");
  }
  const actual = await realpath(target), relation = path.relative(root, actual);
  if (relation.startsWith("..") || path.isAbsolute(relation)) fail("OUTSIDE_PROJECT");
  const info = await lstat(target);
  if (!info.isFile() || info.size > max) fail("PROJECT_FILE_LIMIT");
  const bytes = await readFile(target);
  if (bytes.length > max) fail("PROJECT_FILE_LIMIT");
  try { return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch { return fail("PROJECT_FILE_ENCODING"); }
}
function manifest(value: unknown): ProjectManifest {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("INVALID_PROJECT_MANIFEST");
  const item = value as ProjectManifest;
  if (Object.keys(item).sort().join(",") !== "components,entry,files,format,languageVersion" || item.format !== "nasaq-project/1" || !["nasaq-language/0.1", "nasaq-language/0.2"].includes(item.languageVersion) || !Array.isArray(item.files) || item.files.length < 1 || item.files.length > 32 || !Array.isArray(item.components) || item.components.length > 16) fail("INVALID_PROJECT_MANIFEST");
  relativeName(item.entry);
  for (const file of item.files) { relativeName(file); if (!file.endsWith(".nasq")) fail("INVALID_PROJECT_SOURCE"); }
  if (!item.files.includes(item.entry) || new Set(item.files.map(file => file.toLowerCase())).size !== item.files.length) fail("INVALID_PROJECT_FILES");
  const keys = new Set<string>();
  for (const component of item.components) {
    if (!component || typeof component !== "object" || Object.keys(component).sort().join(",") !== "id,language,version" || typeof component.id !== "string" || typeof component.version !== "string" || !components.some(c => c.id === component.id && c.language === component.language && c.version === component.version)) fail("UNSUPPORTED_PROJECT_COMPONENT");
    const key = `${component.language}:${component.id}`; if (keys.has(key)) fail("DUPLICATE_PROJECT_COMPONENT"); keys.add(key);
  }
  return item;
}
/** Local deterministic inspection. Source fingerprints are integrity checks, not signatures or native build attestations. */
export async function inspectProject(directory: string) {
  const root = await rootPath(directory);
  const spec = manifest(JSON.parse(await safeFile(root, "nasaq.json", 32768)));
  const files: Array<{ path: string; sha256: string; flow: string; input: string; output: string | null }> = [];
  for (const file of [...spec.files].sort()) {
    const source = await safeFile(root, file);
    if (!sourceCompatibility(source, spec.languageVersion).compatible) fail("PROJECT_SOURCE_INCOMPATIBLE");
    const checked = analyze(source);
    if (!checked.valid || !checked.program) fail("PROJECT_SOURCE_INVALID");
    const program = checked.program!;
    for (const imported of program.imports) {
      const component = findComponent(imported.language, imported.component);
      if (!component || !spec.components.some(c => c.language === component.language && c.id === component.id && c.version === component.version)) fail("UNLOCKED_COMPONENT_IMPORT");
    }
    files.push({ path: file, sha256: hash(source), flow: program.flow, input: program.inputType, output: checked.outputType });
  }
  const packageRoot = fileURLToPath(new URL("../../", import.meta.url));
  const pinned = [];
  for (const selected of [...spec.components].sort((a, b) => `${a.language}:${a.id}`.localeCompare(`${b.language}:${b.id}`, "en"))) {
    const component = components.find(c => c.id === selected.id && c.language === selected.language && c.version === selected.version)!;
    const source = await safeFile(packageRoot, component.source);
    pinned.push({ ...selected, sha256: hash(canonical({ component, source, input: schemas[component.input], output: schemas[component.output] })) });
  }
  return { format: "nasaq-lock/1" as const, manifestHash: hash(canonical(spec)), languageVersion: spec.languageVersion, entry: spec.entry, files, components: pinned, execution: "not-performed" as const };
}
export async function resolveProject(directory: string) {
  const root = await rootPath(directory), expected = await inspectProject(root);
  const supplied: unknown = JSON.parse(await safeFile(root, "nasaq.lock.json", 65536));
  if (canonical(expected) !== canonical(supplied)) fail("PROJECT_LOCK_MISMATCH");
  return expected;
}
export async function writeProjectLock(directory: string) {
  const root = await rootPath(directory), lock = await inspectProject(root);
  // Exclusive creation: never silently renew a changed lock or overwrite an existing user's file.
  await writeFile(path.join(root, "nasaq.lock.json"), JSON.stringify(lock, null, 2) + "\n", { flag: "wx" });
  return lock;
}
