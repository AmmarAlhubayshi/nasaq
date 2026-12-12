import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  writeFile,
  mkdir,
  rm,
  symlink,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { taskAppExample } from "../src/build/spec.ts";
import { validateAppSpec } from "../src/build/validate-spec.ts";
import { parseApp } from "../src/build/parse-app.ts";
import { planApp, generateApp } from "../src/build/generate.ts";

test("JSON and .nasq app sources normalize to the same supported specification", async () => {
  const source = await readFile("examples/apps/tasks.nasq", "utf8");
  assert.deepEqual(parseApp(source).spec, taskAppExample);
  assert.deepEqual(
    validateAppSpec(
      JSON.parse(await readFile("examples/apps/tasks.json", "utf8")),
    ).spec,
    taskAppExample,
  );
});
test("app validation rejects unsupported features, unknown fields and malicious path-like IDs", () => {
  for (const patch of [
    { version: "nasaq-app/9" },
    { blueprint: "any-program" },
    { shell: "run" },
    { app: { ...taskAppExample.app, id: "../../escape" } },
    { storage: "remote" },
    { acceptance: [] },
    { page: { ...taskAppExample.page, manage: "Unknown" } },
  ]) {
    assert.equal(validateAppSpec({ ...taskAppExample, ...patch }).valid, false);
  }
  assert.equal(validateAppSpec(JSON.parse('{"__proto__":{}}')).valid, false);
});
test("app grammar rejects duplicate declarations, arbitrary code and free-form expectations", async () => {
  const source = await readFile("examples/apps/tasks.nasq", "utf8");
  for (const bad of [
    source.replace('id "my-tasks"', 'id "x" id "y"'),
    source + " process.exit()",
    source.replace("accept create", 'expect "it works"'),
    source.replace("manage Task", "manage Other"),
    source.replace("default false", "default true"),
  ])
    assert.equal(parseApp(bad).spec, null);
  assert.equal(parseApp("x".repeat(32_769)).spec, null);
});
test("generator plan is deterministic and never labels acceptance criteria tested", async () => {
  const first = await planApp(taskAppExample),
    second = await planApp(taskAppExample);
  assert.deepEqual(first, second);
  assert.ok(
    first.manifest.acceptance.every((item) => item.status === "not-run"),
  );
  assert.equal(first.manifest.execution, "not-performed");
  assert.ok(first.files["store.mjs"].includes("DatabaseSync"));
  assert.ok(first.files["docs/knowledge/00-index.md"]);
});
test("generated source matches reviewed template bytes and recorded hashes", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "nasaq-build-"));
  try {
    const target = path.join(directory, "my-app");
    const result = await generateApp(taskAppExample, target);
    assert.equal(result.execution, "not-performed");
    for (const item of result.manifest.files) {
      const data = await readFile(path.join(target, item.path));
      assert.equal(
        createHash("sha256").update(data).digest("hex"),
        item.sha256,
        item.path,
      );
    }
    assert.equal(
      await readFile(path.join(target, "app.mjs"), "utf8"),
      await readFile("templates/local-crud/app.mjs", "utf8"),
    );
    assert.equal(
      (await readdir(target)).includes("data"),
      false,
      "generation must not start the application",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test("existing source and data survive a refused regeneration", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "nasaq-overwrite-"));
  try {
    const target = path.join(directory, "app");
    await generateApp(taskAppExample, target);
    await writeFile(path.join(target, "app.mjs"), "user edit");
    await mkdir(path.join(target, "data"));
    await writeFile(path.join(target, "data/keep.txt"), "user data");
    await assert.rejects(generateApp(taskAppExample, target), /already exists/);
    assert.equal(
      await readFile(path.join(target, "app.mjs"), "utf8"),
      "user edit",
    );
    assert.equal(
      await readFile(path.join(target, "data/keep.txt"), "utf8"),
      "user data",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test("symlink or junction output parents are rejected without writing through them", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "nasaq-junction-"));
  try {
    const real = path.join(directory, "real"),
      link = path.join(directory, "link");
    await mkdir(real);
    await symlink(
      real,
      link,
      process.platform === "win32" ? "junction" : "dir",
    );
    await assert.rejects(
      generateApp(taskAppExample, path.join(link, "escape")),
      /symlinks or junctions/,
    );
    assert.deepEqual(await readdir(real), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test("text that resembles script stays JSON configuration, never emitted source code", async () => {
  const title = '</script><script>alert("x")</script>';
  const plan = await planApp({
    ...taskAppExample,
    app: { ...taskAppExample.app, title },
  });
  assert.equal(JSON.parse(plan.files["app.config.json"]).title, title);
  assert.equal(plan.files["public/index.html"].includes(title), false);
  assert.equal(plan.files["app.mjs"].includes(title), false);
});

test("tool-directory exclusions are case-insensitive on all platforms", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "nasaq-tool-path-"));
  try {
    const tools = path.join(directory, ".GIT"); await mkdir(tools);
    await assert.rejects(generateApp(taskAppExample, path.join(tools, "app")), /tool\/dependency/);
    assert.deepEqual(await readdir(tools), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
