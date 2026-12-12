import { readFile } from "node:fs/promises";
import { interpretIntent } from "../src/core/intent.ts";
import { validateAppSpec } from "../src/build/validate-spec.ts";
import { analyze } from "../src/core/analyze.ts";
import { examples } from "../src/core/examples.ts";
const cases = JSON.parse(
  await readFile(
    new URL("../tests/fixtures/intent-cases.json", import.meta.url),
    "utf8",
  ),
) as Array<{ input: string; expected: string; title?: string }>;
let correct = 0,
  falseAcceptance = 0;
for (const item of cases) {
  const result = interpretIntent(item.input);
  const actual = result.status === "supported" ? result.target : result.status;
  let validOutput = true;
  if (result.status === "supported") {
    if (result.target === "app")
      validOutput =
        !!validateAppSpec(result.spec).spec &&
        (!item.title || result.spec.app.title === item.title);
    else {
      const example = examples.find((item) => item.id === result.exampleId);
      validOutput = !!example && analyze(example.source, example.input).valid;
    }
  }
  if (actual === item.expected && validOutput) correct++;
  if (
    ["clarify", "unsupported"].includes(item.expected) &&
    result.status === "supported"
  )
    falseAcceptance++;
  if (actual !== item.expected || !validOutput)
    console.error(
      JSON.stringify({ input: item.input, expected: item.expected, actual }),
    );
}
const passed = correct === cases.length && falseAcceptance === 0;
console.log(
  JSON.stringify(
    {
      suite: "intent-regression/1",
      mode: "local-rules",
      cases: cases.length,
      correct,
      falseAcceptance,
      passed,
      scope:
        "Fixed command regression corpus; not a measure of general language or AI understanding.",
    },
    null,
    2,
  ),
);
if (!passed) process.exitCode = 1;
