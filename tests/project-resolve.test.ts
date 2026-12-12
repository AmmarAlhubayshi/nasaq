import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, symlink, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { inspectProject, resolveProject, writeProjectLock } from "../src/project/resolve.ts";
const source = 'use typescript "numbers@1.0.0" as n; flow x(v: Order) { return v |> n.prepare; }';
const spec = { format: "nasaq-project/1", languageVersion: "nasaq-language/0.2", entry: "main.nasq", files: ["main.nasq"], components: [{ id: "numbers", language: "typescript", version: "1.0.0" }] };
async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "nasaq-project-"));
  await writeFile(path.join(root, "nasaq.json"), JSON.stringify(spec)); await writeFile(path.join(root, "main.nasq"), source);
  return root;
}
test("locked resolution is deterministic and source/hash/component tampering stops loading", async () => {
  const root = await fixture(), first = await writeProjectLock(root);
  assert.deepEqual(await resolveProject(root), first);
  assert.deepEqual(await inspectProject(root), first);
  await assert.rejects(writeProjectLock(root), { code: "EEXIST" });
  await writeFile(path.join(root, "main.nasq"), source + "\n# changed");
  await assert.rejects(resolveProject(root), { code: "PROJECT_LOCK_MISMATCH" });
  await writeFile(path.join(root, "main.nasq"), source);
  const lock = JSON.parse(await readFile(path.join(root, "nasaq.lock.json"), "utf8")); lock.components[0].sha256 = "0".repeat(64);
  await writeFile(path.join(root, "nasaq.lock.json"), JSON.stringify(lock));
  await assert.rejects(resolveProject(root), { code: "PROJECT_LOCK_MISMATCH" });
});
test("portable path policy rejects traversal, Windows ADS/reserved names, duplicates and unknown manifest keys", async () => {
  const root = await fixture();
  for (const file of ["../main.nasq", "C:/main.nasq", "a\\main.nasq", "main.nasq:secret", "CON.nasq", "a./main.nasq"]) {
    await writeFile(path.join(root, "nasaq.json"), JSON.stringify({ ...spec, entry: file, files: [file] }));
    await assert.rejects(inspectProject(root), { code: "UNSAFE_PROJECT_PATH" });
  }
  for (const change of [{ scripts: {} }, { files: ["main.nasq", "MAIN.nasq"] }, { components: [] }]) {
    await writeFile(path.join(root, "nasaq.json"), JSON.stringify({ ...spec, ...change }));
    await assert.rejects(inspectProject(root));
  }
});
test("Windows junction cannot import a source outside the selected project", async () => {
  const root = await fixture(), outside = await fixture();
  const link = path.join(root, "linked");
  await symlink(outside, link, process.platform === "win32" ? "junction" : "dir");
  await writeFile(path.join(root, "nasaq.json"), JSON.stringify({ ...spec, entry: "linked/main.nasq", files: ["linked/main.nasq"] }));
  await assert.rejects(inspectProject(root), { code: "PROJECT_LINK_REJECTED" });
  await assert.rejects(inspectProject(link), { code: "UNSAFE_PROJECT_ROOT" });
});
