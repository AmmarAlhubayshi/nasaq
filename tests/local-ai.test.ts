import test from "node:test";
import assert from "node:assert/strict";
import { validateAiProposal } from "../src/server/local-ai.ts";
test("AI output cannot introduce code, commands, unknown actions or invalid specs", () => {
  assert.equal(
    validateAiProposal({ action: "task-app", title: "مهامي", message: "" })
      .status,
    "supported",
  );
  assert.equal(
    validateAiProposal({
      action: "unsupported",
      title: "",
      message: "الدفع غير مدعوم",
    }).status,
    "unsupported",
  );
  for (const proposal of [
    null,
    { action: "shell", title: "", message: "" },
    { action: "task-app", title: "", message: "" },
    { action: "task-app", title: "س", message: "", command: "rm -rf" },
  ])
    assert.throws(() => validateAiProposal(proposal));
});
