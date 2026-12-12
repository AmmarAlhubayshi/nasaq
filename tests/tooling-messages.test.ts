import test from "node:test";
import assert from "node:assert/strict";
import { renameVariable, ToolingError } from "../src/core/tooling.ts";
import { toolingMessage } from "../src/web/tooling-messages.ts";
test("UI maps typed tooling failures to Arabic without matching English messages", () => {
  const source = 'use typescript "numbers" as n\nflow x(v: Order) { return v |> n.prepare }';
  assert.throws(() => renameVariable(source, source.indexOf("v:"), "return"), (error: unknown) => {
    assert.ok(error instanceof ToolingError);
    assert.equal(error.code, "NAME_CONFLICT");
    assert.match(toolingMessage(error), /اختر اسمًا/);
    assert.doesNotMatch(toolingMessage(error), /Unsafe/);
    return true;
  });
  assert.equal(toolingMessage(new ToolingError("INVALID_SYNTAX", "علامة مفقودة")), "علامة مفقودة");
  assert.doesNotMatch(toolingMessage(new Error("private error details")), /private/);
});
