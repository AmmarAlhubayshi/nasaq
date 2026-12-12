import test from "node:test";
import assert from "node:assert/strict";
import { components } from "../src/core/registry.ts";
import { verifyAdapter } from "../src/server/conformance.ts";
test("protocol conformance runs registered adapters and rejects bad input before execution", async () => {
  const report = await verifyAdapter(
    components.find((c) => c.id === "offset")!,
  );
  assert.equal(report.passed, true, JSON.stringify(report));
  assert.deepEqual(report.checks, {
    validInput: true,
    outputContract: true,
    rejectInvalidBeforeExecution: true,
  });
});
