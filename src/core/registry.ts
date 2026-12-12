import { adapterManifests, type AdapterManifest } from "./adapter-manifests.ts";
import type { Component, Schema, Language } from "./types.ts";
import { validateContract } from "./contracts.ts";

export const languageNames: Record<Language, string> = {
  typescript: "TypeScript",
  javascript: "JavaScript",
  python: "Python",
  c: "C",
  cpp: "C++",
  csharp: "C#",
  wasm: "WASM",
};

export const schemas: Record<string, Schema> = {
  TaskBatch: {
    owner: "string",
    tasks: {
      array: { object: { title: "string", done: "boolean" } },
      maxItems: 100,
    },
  },
  TaskSummary: { total: "number", completed: "number", remaining: "number" },
  Order: { customer: "string", amount: "number" },
  NumberValue: { value: "number" },
  NumberReport: { value: "number", squared: "number", positive: "boolean" },
  Quote: {
    customer: "string",
    amount: "number",
    discount: "number",
    total: "number",
  },
  Assessment: {
    customer: "string",
    total: "number",
    risk: "number",
    approved: "boolean",
  },
  Receipt: {
    customer: "string",
    total: "number",
    approved: "boolean",
    message: "string",
  },
};

const trustedSources: Record<string, string> = {
  orders: "src/server/builtins.ts",
  risk: "components/python/worker.py",
  receipt: "components/javascript/receipt.mjs",
  numbers: "src/server/builtins.ts",
  adjust: "components/javascript/receipt.mjs",
  scale: "components/native/scale.c",
  clamp: "components/native/clamp.cpp",
  inspect: "components/python/worker.py",
  offset: "components/csharp/Program.cs",
  batchstats: "components/python/worker.py",
  wasmdouble: "components/wasm/double.c",
};

export const contractVersions: Record<string, number> = Object.fromEntries(
  Object.keys(schemas).map((name) => [name, 1]),
);

export function validateAdapterManifest(manifest: AdapterManifest): string[] {
  const errors: string[] = [];
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(manifest.version))
    errors.push("Invalid exact adapter version");
  if (manifest.protocol !== "nasaq-json/1")
    errors.push("Unsupported adapter protocol");
  for (const [name, version] of [
    [manifest.input, manifest.inputVersion],
    [manifest.output, manifest.outputVersion],
  ] as const) {
    if (!Object.hasOwn(schemas, name) || contractVersions[name] !== version)
      errors.push(`Unsupported contract revision: ${name}@${version}`);
  }
  return errors;
}

export const components: readonly Component[] = Object.freeze(
  adapterManifests.map((manifest) => {
    const errors = validateAdapterManifest(manifest);
    if (errors.length || !Object.hasOwn(trustedSources, manifest.id))
      throw new Error(
        `Invalid bundled adapter ${manifest.id}: ${errors.join("; ")}`,
      );
    return Object.freeze({ ...manifest, source: trustedSources[manifest.id] });
  }),
);

export function findComponent(language: Language, reference: string) {
  const match =
    /^([a-z][a-z0-9-]*)(?:@((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)))?$/.exec(
      reference,
    );
  if (!match) return undefined;
  const [, id, version] = match;
  return components.find(
    (component) =>
      component.language === language &&
      component.id === id &&
      component.version === (version ?? "1.0.0"),
  );
}

export function validateData(value: unknown, schemaName: string): string[] {
  if (!Object.hasOwn(schemas, schemaName))
    return [`Unknown contract: ${schemaName}`];
  return validateContract(value, schemas[schemaName]);
}
