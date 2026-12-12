import { createHash, randomUUID } from "node:crypto";
import { interpretIntent, type IntentResult } from "../core/intent.ts";
import { examples } from "../core/examples.ts";
import { analyze } from "../core/analyze.ts";
import { validateAppSpec } from "../build/validate-spec.ts";
import { interpretWithLocalAi } from "./local-ai.ts";

/** A review envelope over current capabilities, not a semantic proof or executable plan. */
export function buildIntentDraft(intent: string, result: IntentResult) {
  if (typeof intent !== "string" || !intent.trim() || intent.length > 2000)
    throw new Error("اكتب طلبًا من حرف واحد وحتى 2000 حرف.");
  if (
    !["local-rules", "local-ai"].includes(result.mode) ||
    !["supported", "clarify", "unsupported"].includes(result.status)
  )
    throw new Error("Invalid interpretation provenance");
  let candidate:
    | {
        kind: "app";
        spec: NonNullable<ReturnType<typeof validateAppSpec>["spec"]>;
      }
    | {
        kind: "flow";
        exampleId: string;
        source: string;
        inputType: string;
        outputType: string;
      }
    | null = null;
  const components: Array<{
    id: string;
    language: string;
    version: string;
    method: string;
    input: string;
    inputVersion: number;
    output: string;
    outputVersion: number;
    provenance: "bundled-registry";
    runtime: "not-checked";
  }> = [];
  const acceptance: Array<{
    id: string;
    requirementIds: string[];
    status: "not-run";
  }> = [];
  const assumptions: string[] = [];
  const limitations: string[] = [
    "تغطية جميع متطلبات الوصف والتعارضات لم تُقيّم آليًا؛ راجع المقترح.",
    "المسودة لا تُنفّذ كودًا ولا تمنح إذن تشغيل أو تعديل ملفات.",
  ];
  let message = "";
  if (result.status === "supported") {
    if (result.target === "app") {
      const valid = validateAppSpec(result.spec);
      if (!valid.spec)
        throw new Error("Invalid candidate application specification");
      candidate = { kind: "app", spec: valid.spec };
      assumptions.push(
        "اختير قالب local-crud@1: تطبيق مهام محلي لمستخدم واحد مع SQLite.",
      );
      limitations.push(
        "القالب لا يوفر حسابات أو دفعًا أو مزامنة؛ أي طلب لهذه الميزات لا يُعد محققًا.",
      );
      for (const id of valid.spec.acceptance)
        acceptance.push({
          id,
          requirementIds: ["request-1"],
          status: "not-run",
        });
    } else if (result.target === "flow") {
      const example = examples.find((item) => item.id === result.exampleId);
      if (!example) throw new Error("Unknown candidate flow");
      const analysis = analyze(example.source, example.input);
      if (!analysis.valid || !analysis.program || !analysis.outputType)
        throw new Error("Candidate failed static analysis");
      candidate = {
        kind: "flow",
        exampleId: example.id,
        source: example.source,
        inputType: analysis.program.inputType,
        outputType: analysis.outputType,
      };
      for (const { component } of analysis.steps)
        components.push({
          id: component.id,
          language: component.language,
          version: component.version,
          method: component.method,
          input: component.input,
          inputVersion: component.inputVersion,
          output: component.output,
          outputVersion: component.outputVersion,
          provenance: "bundled-registry",
          runtime: "not-checked",
        });
      assumptions.push(
        "المقترح مثال مرفق بمدخلات تجريبية؛ ليس تركيبًا حرًا لمكونات جديدة.",
      );
      for (const id of ["input-contract", "output-contract"])
        acceptance.push({
          id,
          requirementIds: ["request-1"],
          status: "not-run",
        });
    } else throw new Error("Unsupported candidate type");
  } else {
    if (
      typeof result.message !== "string" ||
      !result.message.trim() ||
      result.message.length > 2000
    )
      throw new Error("Invalid interpretation message");
    message = result.message;
  }
  const content = {
    format: "nasaq-intent-draft/1" as const,
    state:
      result.status === "supported"
        ? ("proposed" as const)
        : result.status === "clarify"
          ? ("needs-clarification" as const)
          : ("unsupported" as const),
    producer: {
      mode: result.mode,
      model: result.mode === "local-ai" ? "qwen3.5:4b" : null,
      modelDigest: "not-captured" as const,
    },
    originalIntent: intent,
    requirements: [
      {
        id: "request-1",
        text: intent,
        source: { start: 0, end: intent.length, units: "utf16" as const },
        granularity: "verbatim-request" as const,
        disposition:
          result.status === "supported"
            ? ("needs-review" as const)
            : result.status === "clarify"
              ? ("needs-clarification" as const)
              : ("unsupported" as const),
      },
    ],
    candidate,
    components,
    assumptions,
    limitations,
    acceptance,
    message,
    assessment: {
      candidateStructure: candidate
        ? ("passed" as const)
        : ("not-applicable" as const),
      requirementCoverage: "not-evaluated" as const,
      conflicts: "not-evaluated" as const,
      permissions: "not-evaluated" as const,
      runtime: "not-run" as const,
    },
    execution: "not-performed" as const,
    approval: "not-granted" as const,
    retention: "response-only" as const,
  };
  return {
    ...content,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    contentHash: createHash("sha256")
      .update(JSON.stringify(content))
      .digest("hex"),
  };
}
export type IntentDraft = ReturnType<typeof buildIntentDraft>;
export async function createIntentDraft(
  body: unknown,
  signal?: AbortSignal,
): Promise<IntentDraft> {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new Error("أرسل نص الطلب والمحرك فقط.");
  const value = body as Record<string, unknown>;
  if (
    Object.keys(value).some((key) => !["intent", "engine"].includes(key)) ||
    (value.engine !== undefined &&
      (typeof value.engine !== "string" ||
        !["local-rules", "local-ai"].includes(value.engine)))
  )
    throw new Error("حقول طلب المسودة غير مدعومة.");
  const result =
    value.engine === "local-ai"
      ? await interpretWithLocalAi(value.intent, signal)
      : interpretIntent(value.intent);
  return buildIntentDraft(value.intent as string, result);
}
