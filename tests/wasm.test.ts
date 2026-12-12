import test from "node:test";
import assert from "node:assert/strict";
import { validateWasm, executeWasm } from "../src/server/wasm.ts";
const module = (body: number[], extra: number[] = []) =>
  new Uint8Array([
    0,
    97,
    115,
    109,
    1,
    0,
    0,
    0,
    1,
    6,
    1,
    96,
    1,
    124,
    1,
    124,
    3,
    2,
    1,
    0,
    ...extra,
    7,
    7,
    1,
    3,
    114,
    117,
    110,
    0,
    0,
    10,
    body.length + 2,
    1,
    body.length,
    ...body,
  ]);
test("import-free WASM runs a numeric export inside a bounded worker", async () => {
  assert.deepEqual(await executeWasm(module([0, 32, 0, 11]), "run", 120), {
    value: 120,
  });
});
test("WASM refuses imports, unbounded memory, oversized and malformed binaries", () => {
  for (const bytes of [
    module([0, 32, 0, 11], [2, 1, 1]),
    module([0, 32, 0, 11], [5, 3, 1, 0, 1]),
    new Uint8Array(65537),
    new Uint8Array([0]),
  ])
    assert.throws(() => validateWasm(bytes));
});
test("WASM infinite loop is terminated and pre-cancelled calls never start", async () => {
  await assert.rejects(
    executeWasm(module([0, 3, 64, 12, 0, 11, 32, 0, 11]), "run", 1, {
      timeoutMs: 150,
    }),
    /deadline/,
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    executeWasm(module([0, 32, 0, 11]), "run", 1, {
      signal: controller.signal,
    }),
    /cancelled/,
  );
});
