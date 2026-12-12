import { test } from "node:test";
import assert from "node:assert/strict";
import { previewApp } from "../src/build/preview.ts";
import { planApp } from "../src/build/generate.ts";
import { taskAppExample } from "../src/build/spec.ts";
import { readFile } from "node:fs/promises";

test("HTTP preview boundary returns canonical spec and the real CLI manifest only", async () => {
  const preview = await previewApp({
    source: JSON.stringify(taskAppExample),
    format: "json",
  });
  assert.deepEqual(preview.manifest, (await planApp(taskAppExample)).manifest);
  assert.deepEqual(Object.keys(preview).sort(), ["manifest", "spec"]);
  assert.equal(preview.manifest.execution, "not-performed");
  assert.ok(
    preview.manifest.acceptance.every((item) => item.status === "not-run"),
  );
});
test("nasq and JSON previews produce the same plan", async () => {
  const source = await readFile(
    new URL("../examples/apps/tasks.nasq", import.meta.url),
    "utf8",
  );
  assert.deepEqual(
    await previewApp({ source, format: "nasq" }),
    await previewApp({
      source: JSON.stringify(taskAppExample),
      format: "json",
    }),
  );
});
test("preview rejects destinations, malformed sources and unsupported blueprints", async () => {
  for (const body of [
    null,
    [],
    { source: "{}", format: "json", out: "elsewhere" },
    { source: "{", format: "json" },
    { source: "x".repeat(32769), format: "nasq" },
    {
      source: JSON.stringify({ ...taskAppExample, blueprint: "arbitrary" }),
      format: "json",
    },
  ]) {
    await assert.rejects(previewApp(body));
  }
});
