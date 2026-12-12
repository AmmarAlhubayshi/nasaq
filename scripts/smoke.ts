import { run } from "../src/server/runner.ts";
import { examples } from "../src/core/examples.ts";
const result = await run(examples[1].source, examples[1].input);
console.log(
  JSON.stringify(
    {
      status: result.status,
      output: result.output,
      error: result.error,
      trace: result.trace.map(({ component, durationMs, status, error }) => ({
        component,
        durationMs,
        status,
        error,
      })),
    },
    null,
    2,
  ),
);
if (result.status !== "passed") process.exitCode = 1;
