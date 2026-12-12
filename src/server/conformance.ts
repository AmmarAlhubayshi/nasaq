import { components, schemas, validateData } from "../core/registry.ts";
import { run } from "./runner.ts";
import type { Component } from "../core/types.ts";
import { sampleField } from "../core/contracts.ts";

/** Exercise a registered worker independently of its implementation language.
 * This verifies protocol/contracts, not arbitrary business correctness or OS isolation. */
export async function verifyAdapter(component: Component) {
  const reference = `${component.id}@${component.version}`;
  const source = `use ${component.language} "${reference}" as adapter\nflow probe(input: ${component.input}) { return input |> adapter.${component.method} }`;
  const input = Object.fromEntries(
    Object.entries(schemas[component.input] ?? {}).map(([key, type]) => [
      key,
      sampleField(type),
    ]),
  );
  const valid = await run(source, input);
  const rejected = await run(source, null);
  return {
    language: component.language,
    adapter: reference,
    passed:
      valid.status === "passed" &&
      validateData(valid.output, component.output).length === 0 &&
      rejected.status === "failed" &&
      rejected.trace.length === 0,
    checks: {
      validInput: valid.status === "passed",
      outputContract:
        valid.output !== undefined &&
        validateData(valid.output, component.output).length === 0,
      rejectInvalidBeforeExecution:
        rejected.status === "failed" && rejected.trace.length === 0,
    },
    ...(valid.error ? { error: valid.error } : {}),
  };
}
export async function verifyRegisteredAdapters() {
  const results = [];
  // Sequential by design: this is protocol verification, not a load benchmark.
  for (const component of components)
    results.push(await verifyAdapter(component));
  return {
    protocol: "nasaq-json/1",
    scope: "Registered trusted workers: protocol and contract checks only",
    passed: results.every((item) => item.passed),
    results,
  };
}
