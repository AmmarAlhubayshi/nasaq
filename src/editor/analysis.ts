import { LANGUAGE_VERSION } from "../core/ast.ts";
import { components, schemas, validateData } from "../core/registry.ts";
import { createToolingSnapshot } from "../core/tooling.ts";
import type { Analysis } from "../core/types.ts";
import { DocumentService } from "./documents.ts";
export type SourceSnapshot = ReturnType<typeof createToolingSnapshot>;
// Exact build-local revision, not a collision-prone digest or authorization token.
export const REGISTRY_REVISION = JSON.stringify({ language: LANGUAGE_VERSION, components, schemas });
export interface AnalysisRequest { version: number; registry: string; source: string }
export interface AnalysisResponse { version: number; registry: string; snapshot?: SourceSnapshot; failed?: true }
/** Input-only validation for editor display. Runner continues to analyze source independently. */
export function checkEditorInput(snapshot: SourceSnapshot, input: unknown): Analysis {
  const analysis = snapshot.analysis, program = analysis.program;
  if (!program || input === undefined || !Object.hasOwn(schemas, program.inputType)) return analysis;
  const span = snapshot.parameterSpan;
  const issues = validateData(input, program.inputType).map(message => ({ severity: "error" as const, category: "type" as const, code: "INPUT_CONTRACT", line: span?.startLine ?? 1, message, span }));
  if (!issues.length) return analysis;
  // Preserve the original analyzer order: import errors, input errors, then step errors/warnings.
  const diagnostics = [...analysis.diagnostics];
  const index = diagnostics.findIndex(issue => !["DUPLICATE_ALIAS", "UNKNOWN_COMPONENT"].includes(issue.code));
  diagnostics.splice(index < 0 ? diagnostics.length : index, 0, ...issues);
  return { ...analysis, valid: false, diagnostics };
}
export function createAnalysisProcessor() {
  const documents = new DocumentService(), uri = "untitled:nasaq-workbench";
  let previousVersion = 0;
  return (request: AnalysisRequest): AnalysisResponse => {
    if (!Number.isSafeInteger(request.version) || request.version < 1 || request.registry !== REGISTRY_REVISION || typeof request.source !== "string" || request.source.length > 32769)
      return { version: request.version, registry: request.registry, failed: true };
    if (request.version <= previousVersion) return { version: request.version, registry: request.registry, failed: true };
    if (!previousVersion) documents.open(uri, request.version, request.source);
    else documents.change(uri, request.version, request.source);
    previousVersion = request.version;
    return { version: request.version, registry: request.registry, snapshot: documents.snapshot(uri, request.version) };
  };
}
