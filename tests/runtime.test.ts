import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/server/runner.ts";
import { examples } from "../src/core/examples.ts";
import { runtimeStates, root } from "../src/server/runtime.ts";
import { jsonProcess } from "../src/server/process.ts";
import { createRuntimeProbe } from "../src/server/runtime-probe.ts";

const detectedRuntimes = await runtimeStates();

test("runtime discovery shares an asynchronous probe without blocking other work", async () => {
  const probe = createRuntimeProbe(process.execPath, [
    "-e",
    "setTimeout(() => process.exit(0), 250)",
  ]);
  const first = probe();
  assert.equal(
    probe(),
    first,
    "concurrent requests should share a single probe",
  );
  const progress = await Promise.race([
    first.then(() => "probe-finished"),
    new Promise<string>((resolve) =>
      setImmediate(() => resolve("event-loop-responsive")),
    ),
  ]);
  assert.equal(progress, "event-loop-responsive");
  assert.equal(await first, true);
  assert.equal(await probe(), true);
});

test("runtime discovery returns unavailable on timeout or failed executable", async () => {
  const slow = createRuntimeProbe(
    process.execPath,
    ["-e", "setTimeout(() => {}, 10000)"],
    100,
  );
  assert.equal(await slow(), false);
  assert.equal(
    await createRuntimeProbe("nasaq-definitely-missing-executable", [])(),
    false,
  );
});

test("real TypeScript → Python → JavaScript execution preserves Arabic JSON", async () => {
  const result = await run(examples[0].source, examples[0].input);
  assert.equal(result.status, "passed", result.error);
  assert.deepEqual(result.output, {
    customer: "سارة",
    total: 216,
    approved: true,
    message: "تم تجهيز طلب سارة",
  });
  assert.equal(result.trace.length, 3);
  assert.equal(result.roles.length, 8);
  assert.ok(result.roles.every((role) => role.mode === "local-check"));
  assert.equal(
    result.roles.find((role) => role.id === "intent")?.status,
    "limited",
  );
});
test(
  "all five languages execute compiled C and C++ binaries",
  {
    skip: !detectedRuntimes
      .filter((state) => ["typescript","javascript","python","c","cpp"].includes(state.language))
      .every((state) => state.available),
  },
  async () => {
    const result = await run(examples[1].source, examples[1].input);
    assert.equal(result.status, "passed", result.error);
    assert.equal(result.trace.length, 5);
    assert.deepEqual(result.output, {
      value: 260,
      squared: 67600,
      positive: true,
    });
    const bounded = await run(examples[1].source, {
      customer: "اختبار",
      amount: 900,
    });
    assert.deepEqual(bounded.output, {
      value: 1000,
      squared: 1000000,
      positive: true,
    });
  },
);
test("invalid contracts stop execution with an empty trace", async () => {
  for (const [source, input] of [
    [examples[2].source, examples[2].input],
    [examples[0].source, { customer: "سارة", amount: "240" }],
  ] as const) {
    const result = await run(source, input);
    assert.equal(result.status, "failed");
    assert.equal(result.trace.length, 0);
  }
});
test("business validation failure stops downstream Python and JS calls", async () => {
  const result = await run(examples[0].source, {
    customer: "سارة",
    amount: -10,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.trace.length, 1);
  assert.equal(result.trace[0].status, "failed");
  assert.ok(result.error?.includes("مبلغ"));
});
test("evidence hash changes with source or input", async () => {
  const first = await run(examples[0].source, examples[0].input);
  const changed = await run(examples[0].source, {
    ...examples[0].input,
    amount: 300,
  });
  assert.notEqual(first.sourceHash, changed.sourceHash);
});
test("process guards reject malformed output and nonzero exits", async () => {
  await assert.rejects(
    jsonProcess(
      process.execPath,
      ["-e", 'process.stdout.write("not-json")'],
      {},
      { cwd: root },
    ),
    /JSON/,
  );
  await assert.rejects(
    jsonProcess(process.execPath, ["-e", "process.exit(2)"], {}, { cwd: root }),
    /فشل/,
  );
});
test("process guards terminate overlarge and timed-out workers", async () => {
  await assert.rejects(
    jsonProcess(
      process.execPath,
      ["-e", 'process.stdout.write("x".repeat(2000))'],
      {},
      { cwd: root, outputLimit: 1000 },
    ),
    /حجم/,
  );
  await assert.rejects(
    jsonProcess(
      process.execPath,
      ["-e", "setTimeout(()=>{},10000)"],
      {},
      { cwd: root, timeoutMs: 100 },
    ),
    /مهلة/,
  );
});
test("pre-aborted execution never runs a component", async () => {
  const controller = new AbortController();
  controller.abort();
  const result = await run(
    examples[0].source,
    examples[0].input,
    controller.signal,
  );
  assert.equal(result.status, "failed");
  assert.equal(result.trace.length, 0);
});
