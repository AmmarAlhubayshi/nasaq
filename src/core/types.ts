import type { SourceSpan } from "./source.ts";
export type Language =
  | "typescript"
  | "javascript"
  | "python"
  | "c"
  | "cpp"
  | "csharp"
  | "wasm";
// WASM is a restricted compilation target, not a claim of another source language.
export type Primitive = "string" | "number" | "boolean";
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };
export type Data = Record<string, JsonValue>;
export type FieldType =
  | Primitive
  | { array: FieldType; maxItems: number }
  | { object: Schema };
export interface Schema {
  [key: string]: FieldType;
}
export interface Diagnostic {
  expected?: string[];
  span?: SourceSpan;
  category?: "syntax" | "semantic" | "type" | "component";
  hint?: string;
  line: number;
  code: string;
  message: string;
  severity: "error" | "warning";
}
export interface Import {
  language: Language;
  component: string;
  alias: string;
  line: number;
}
export interface Step {
  variable: string;
  alias: string;
  method: string;
  argument: string;
  line: number;
}
export interface Program {
  declaredOutputType?: string;
  imports: Import[];
  flow: string;
  parameter: string;
  inputType: string;
  steps: Step[];
  returns: string;
}
export interface Component {
  version: string;
  protocol: "nasaq-json/1";
  inputVersion: number;
  outputVersion: number;
  id: string;
  language: Language;
  name: string;
  description: string;
  method: string;
  input: string;
  output: string;
  transport: "in-process" | "json-process" | "wasm-worker";
  source: string;
}
export interface Analysis {
  valid: boolean;
  diagnostics: Diagnostic[];
  program: Program | null;
  steps: Array<
    Step & { component: Component; inputType: string; outputType: string }
  >;
  outputType: string | null;
}
export interface RuntimeState {
  language: Language;
  available: boolean;
  detail: string;
}
export interface Trace {
  index: number;
  component: string;
  componentVersion: string;
  language: Language;
  inputType: string;
  outputType: string;
  durationMs: number;
  input: Data;
  output?: Data;
  status: "passed" | "failed";
  error?: string;
}
export interface RoleReport {
  id: string;
  name: string;
  status: "passed" | "blocked" | "limited";
  detail: string;
  mode: "local-check";
}
export interface RunResult {
  id: string;
  status: "passed" | "failed";
  sourceHash: string;
  startedAt: string;
  durationMs: number;
  trace: Trace[];
  output?: Data;
  error?: string;
  analysis: Analysis;
  roles: RoleReport[];
}
