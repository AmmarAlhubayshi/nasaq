import test from "node:test";
import assert from "node:assert/strict";
import { validateData } from "../src/core/registry.ts";
import { run } from "../src/server/runner.ts";
test("nested arrays pass JSON to Python and reject hidden invalid fields", async () => {
  const input = {
    owner: "سارة",
    tasks: [
      { title: "بناء", done: true },
      { title: "اختبار", done: false },
    ],
  };
  assert.deepEqual(validateData(input, "TaskBatch"), []);
  const result = await run(
    'use python "batchstats@1.0.0" as stats\nflow batch(input: TaskBatch) { return input |> stats.summarize }',
    input,
  );
  assert.equal(result.status, "passed", result.error);
  assert.deepEqual(result.output, { total: 2, completed: 1, remaining: 1 });
  for (const tasks of [
    [{ title: "س", done: "true" }],
    [{ title: "س", done: true, secret: "x" }],
    Array(101).fill({ title: "س", done: true }),
  ])
    assert.ok(validateData({ ...input, tasks }, "TaskBatch").length);
  assert.ok(
    validateData(
      { owner: "س", tasks: [Object.create({ title: "س", done: true })] },
      "TaskBatch",
    ).length,
  );
  assert.ok(validateData({}, "__proto__").length);
});
