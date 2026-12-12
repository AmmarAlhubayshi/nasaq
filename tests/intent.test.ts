import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { interpretIntent } from "../src/core/intent.ts";
import { validateAppSpec } from "../src/build/validate-spec.ts";

const cases = JSON.parse(
  await readFile(
    new URL("./fixtures/intent-cases.json", import.meta.url),
    "utf8",
  ),
) as Array<{ input: string; expected: string; title?: string }>;
test("intent corpus: accepted commands, ambiguity and unmet requirements have correct outcomes", () => {
  for (const item of cases) {
    const result = interpretIntent(item.input);
    const label = result.status === "supported" ? result.target : result.status;
    assert.equal(label, item.expected, item.input);
    if (result.status === "supported" && result.target === "app") {
      assert.ok(validateAppSpec(result.spec).spec);
      if (item.title) assert.equal(result.spec.app.title, item.title);
    }
  }
});
test("intent refuses malformed or excessive input and keeps title text as data", () => {
  for (const value of [null, {}, "", "x".repeat(2001)])
    assert.throws(() => interpretIntent(value));
  const result = interpretIntent(
    'أنشئ تطبيق مهام باسم "<script>alert(1)</script>"',
  );
  assert.equal(result.status, "supported");
  if (result.status === "supported" && result.target === "app")
    assert.equal(result.spec.app.title, "<script>alert(1)</script>");
});
