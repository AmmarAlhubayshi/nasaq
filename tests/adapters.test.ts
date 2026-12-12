import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/core/analyze.ts";
import {
  findComponent,
  components,
  validateAdapterManifest,
} from "../src/core/registry.ts";
import { run } from "../src/server/runner.ts";
import { executeComponent } from "../src/server/runtime.ts";

const source =
  'use typescript "numbers@1.0.0" as numbers\nuse javascript "adjust@1.0.0" as adjust\nflow pinned(order: Order) { return order |> numbers.prepare |> adjust.apply }';
test("exact pinned adapters resolve and execute through normal contracts", async () => {
  const result = await run(source, { customer: "سارة", amount: 120 });
  assert.equal(result.status, "passed");
  assert.deepEqual(result.output, { value: 130 });
  assert.ok(result.trace.every((item) => item.componentVersion === "1.0.0"));
  assert.equal(findComponent("javascript", "adjust@1.0.0")?.id, "adjust");
});
test("adapter descriptors reject incompatible contract revisions before registry construction", () => {
  const component = components[0];
  assert.deepEqual(validateAdapterManifest(component), []);
  assert.match(
    validateAdapterManifest({ ...component, inputVersion: 2 }).join(),
    /Unsupported contract revision/,
  );
  assert.match(
    validateAdapterManifest({ ...component, version: "latest" }).join(),
    /Invalid exact adapter version/,
  );
  assert.match(
    validateAdapterManifest({ ...component, output: "Missing" }).join(),
    /Unsupported contract revision/,
  );
  assert.ok(Object.isFrozen(components));
  assert.ok(components.every(Object.isFrozen));
});
test("unavailable versions and ranges fail statically without running components", async () => {
  for (const version of [
    "2.0.0",
    "^1.0.0",
    "latest",
    "1",
    "01.0.0",
    "1.0.0@extra",
  ]) {
    const text = source.replace("numbers@1.0.0", `numbers@${version}`);
    const analysis = analyze(text);
    assert.equal(analysis.valid, false);
    assert.ok(analysis.diagnostics.some(issue => issue.code === "UNKNOWN_COMPONENT"));
    assert.equal(
      (await run(text, { customer: "سارة", amount: 120 })).trace.length,
      0,
    );
  }
});
test("legacy imports keep their current bundled resolution", () => {
  assert.equal(
    findComponent("typescript", "numbers"),
    findComponent("typescript", "numbers@1.0.0"),
  );
});
test("executor independently refuses forged source paths and adapter identities", async () => {
  const component = components.find((c) => c.id === "numbers")!;
  for (const forged of [
    { ...component, source: "../../outside.ts" },
    { ...component, id: "unexpected" },
    { ...component, method: "unexpected" },
  ]) {
    await assert.rejects(
      executeComponent(forged, { customer: "سارة", amount: 120 }),
      /السجل الموثوق/,
    );
  }
});
