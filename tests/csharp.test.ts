import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/server/runner.ts";

test("C# joins the five existing languages with contract-checked JSON", async () => {
  const source = `use typescript "numbers@1.0.0" as numbers
use javascript "adjust@1.0.0" as adjust
use c "scale@1.0.0" as scale
use cpp "clamp@1.0.0" as clamp
use csharp "offset@1.0.0" as offset
use python "inspect@1.0.0" as inspect
flow six(order: Order) {
 return order |> numbers.prepare |> adjust.apply |> scale.double |> clamp.limit |> offset.add |> inspect.describe
}`;
  const result = await run(source, { customer: "سارة", amount: 120 });
  assert.equal(result.status, "passed", result.error);
  assert.deepEqual(
    result.trace.map((s) => s.language),
    ["typescript", "javascript", "c", "cpp", "csharp", "python"],
  );
  assert.deepEqual(result.output, {
    value: 263,
    squared: 69169,
    positive: true,
  });
});
