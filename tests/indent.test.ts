import test from "node:test";
import assert from "node:assert/strict";
import { indentSource } from "../src/web/indent.ts";
test("caret indentation adds four spaces at the exact cursor", () => {
  assert.deepEqual(indentSource("ab", 1, 1), { text: "a    b", start: 5, end: 5 });
});
test("block indentation preserves selected text and excludes an unselected next line", () => {
  assert.deepEqual(indentSource("abc\ndef\nghi", 0, 8), { text: "    abc\n    def\nghi", start: 4, end: 16 });
  assert.equal(indentSource("abc\ndef", 1, 6).text, "    abc\n    def");
});
test("indentation preserves CRLF and validates ranges", () => {
  assert.equal(indentSource("abc\r\ndef\r\nghi", 0, 10).text, "    abc\r\n    def\r\nghi");
  assert.equal(indentSource("\nnext", 0, 1).text, "    \nnext");
  assert.throws(() => indentSource("abc", -1, 2));
  assert.throws(() => indentSource("abc", 2, 1));
});
