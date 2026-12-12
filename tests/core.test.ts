import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/core/analyze.ts";
import { parse } from "../src/core/parser.ts";
import { examples } from "../src/core/examples.ts";
import { validateData } from "../src/core/registry.ts";

test("five-language flow parses with ordered explicit bindings", () => {
  const result = analyze(examples[1].source, examples[1].input);
  assert.equal(result.valid, true);
  assert.deepEqual(
    result.steps.map((step) => step.component.language),
    ["typescript", "javascript", "c", "cpp", "python"],
  );
  assert.equal(result.outputType, "NumberReport");
});
test("contract mismatch is detected before any execution", () => {
  const result = analyze(examples[2].source, examples[2].input);
  assert.equal(result.valid, false);
  assert.ok(result.diagnostics.some((item) => item.code === "TYPE_MISMATCH"));
});
test("unknown components and traversal imports cannot become executable paths", () => {
  for (const id of ["../../worker", "process", "child_process"]) {
    const result = analyze(examples[0].source.replace('"orders"', `"${id}"`));
    assert.equal(result.valid, false);
    assert.ok(
      result.diagnostics.some((item) => item.code === "UNKNOWN_COMPONENT"),
    );
  }
});
test("grammar rejects arbitrary JS and trailing programs", () => {
  for (const suffix of [
    "; process.exit()",
    "\nflow x(a: Order) { return a }",
    "\n<script>",
  ]) {
    assert.equal(parse(examples[0].source + suffix).program, null);
  }
});
test("unclosed strings and oversized source produce bounded diagnostics", () => {
  assert.equal(parse('use python "risk').diagnostics[0].code, "SYNTAX");
  assert.equal(parse("a".repeat(32_769)).diagnostics[0].code, "SOURCE_LIMIT");
});
test("undefined variables, duplicate aliases and wrong methods are rejected", () => {
  const cases = [
    [
      examples[0].source.replace(
        "pricing.quote(order)",
        "pricing.quote(missing)",
      ),
      "UNKNOWN_VARIABLE",
    ],
    [examples[0].source.replace("as risk", "as pricing"), "DUPLICATE_ALIAS"],
    [
      examples[0].source.replace("pricing.quote", "pricing.exec"),
      "UNKNOWN_METHOD",
    ],
    [
      examples[0].source.replace("return result", "return missing"),
      "UNKNOWN_RETURN",
    ],
    [
      examples[0].source.replace("let result", "let quote"),
      "DUPLICATE_VARIABLE",
    ],
  ];
  for (const [source, code] of cases)
    assert.ok(
      analyze(source).diagnostics.some((item) => item.code === code),
      code,
    );
});
test("strict data boundaries reject extra fields, inherited fields and unsafe numbers", () => {
  assert.deepEqual(validateData({ value: 42 }, "NumberValue"), []);
  for (const input of [
    { value: NaN },
    { value: Infinity },
    { value: 1e10 },
    { value: "42" },
    { value: 1, extra: true },
    Object.create({ value: 1 }),
    null,
    [],
  ])
    assert.ok(validateData(input, "NumberValue").length > 0);
  assert.ok(
    validateData(JSON.parse('{"value":1,"__proto__":{}}'), "NumberValue")
      .length > 0,
  );
});
