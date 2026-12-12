import { LANGUAGE_VERSION, type AstNode } from "./ast.ts";
import { parse } from "./parser.ts";
import type { SourceSpan } from "./source.ts";
import type { Diagnostic } from "./types.ts";
import { SUPPORTED_SOURCE_VERSIONS, versionSupport } from "./version-support.ts";
export { SUPPORTED_SOURCE_VERSIONS } from "./version-support.ts";

const definitions = [
  { id: "flow-block", since: "nasaq-language/0.1", description: "تعريف تدفق بأقواس" },
  { id: "def-layout", since: "nasaq-language/0.1", description: "تعريف بإزاحة أربع مسافات" },
  { id: "component-imports", since: "nasaq-language/0.1", description: "استيراد قدرة باسم مستعار" },
  { id: "typed-input", since: "nasaq-language/0.1", description: "وسيط واحد بعقد مسجل" },
  { id: "call-bindings", since: "nasaq-language/0.1", description: "ربط نتيجة استدعاء بمتغير" },
  { id: "await-marker", since: "nasaq-language/0.1", description: "علامة await الاختيارية للتنفيذ المتسلسل" },
  { id: "return-value", since: "nasaq-language/0.1", description: "إرجاع قيمة معرف واحد" },
  { id: "return-pipeline", since: "nasaq-language/0.1", description: "تمرير ناتج الإرجاع عبر مكونات" },
  { id: "exact-component-pin", since: "nasaq-language/0.1", description: "مرجع مكون بإصدار دقيق" },
  { id: "declared-output-contract", since: "nasaq-language/0.2", description: "تصريح عقد الخرج الاختياري بالسهم" },
] as const;
export const LANGUAGE_FEATURES = Object.freeze(definitions.map(item => Object.freeze(item)));
type FeatureId = typeof definitions[number]["id"];
interface CompatibilityIssue {
  code: "UNSUPPORTED_LANGUAGE_VERSION" | "UNSUPPORTED_SOURCE_FEATURE";
  severity: "error";
  message: string;
  span?: SourceSpan;
  hint?: string;
}
/** Syntax feature compatibility only. Does not resolve components, validate data or run code. */
export function sourceCompatibility(source: string, target: string) {
  const parsed = parse(source);
  const targetSupported = versionSupport(target).compatible;
  const features = new Map<FeatureId, { id: FeatureId; since: string; description: string; span: SourceSpan }>();
  const add = (id: FeatureId, span: SourceSpan) => {
    if (!features.has(id)) features.set(id, { ...LANGUAGE_FEATURES.find(item => item.id === id)!, span });
  };
  const visit = (node: AstNode) => {
    switch (node.kind) {
      case "Flow":
        add(parsed.ast!.syntax === "def" ? "def-layout" : "flow-block", node.span);
        if (node.outputTypeSpan) add("declared-output-contract", node.outputTypeSpan);
        break;
      case "Import":
        add("component-imports", node.span);
        if (/@[0-9]+\.[0-9]+\.[0-9]+$/.test(node.component)) add("exact-component-pin", node.span);
        break;
      case "Parameter": add("typed-input", node.span); break;
      case "Assignment":
        add("call-bindings", node.span);
        if (node.awaited) add("await-marker", node.span);
        break;
      case "Return":
        add("return-value", node.span);
        if (node.children.length) add("return-pipeline", node.children[0].span);
        break;
    }
    node.children.forEach(visit);
  };
  if (parsed.ast) visit(parsed.ast);
  const issues: Array<Diagnostic | CompatibilityIssue> = [...parsed.diagnostics];
  if (!targetSupported) issues.push({ code: "UNSUPPORTED_LANGUAGE_VERSION", severity: "error", message: "إصدار اللغة المستهدف غير مدعوم؛ اختر 0.1 أو 0.2 بصيغته الكاملة." });
  const index = (version: string) => (SUPPORTED_SOURCE_VERSIONS as readonly string[]).indexOf(version);
  const detected = [...features.values()].sort((a, b) => a.span.start - b.span.start || a.id.localeCompare(b.id));
  if (targetSupported) for (const feature of detected) {
    if (index(feature.since) > index(target)) issues.push({ code: "UNSUPPORTED_SOURCE_FEATURE", severity: "error", message: `الميزة «${feature.description}» تتطلب ${feature.since}.`, span: feature.span, hint: "اختر إصدارًا يدعم الميزة؛ حذف تصريح العقد يزيل فحصًا مقصودًا ولا يُطبّق تلقائيًا." });
  }
  const minimumSourceVersion = parsed.ast ? detected.reduce((minimum, feature) => index(feature.since) > index(minimum) ? feature.since : minimum, "nasaq-language/0.1") : null;
  return { requested: target, supported: LANGUAGE_VERSION, supportedVersions: [...SUPPORTED_SOURCE_VERSIONS], targetSupported, syntaxValid: !!parsed.ast, compatible: targetSupported && !!parsed.ast && issues.length === 0,
    minimumSourceVersion, features: detected, issues, scope: "source-syntax-features" as const, semanticValidation: "not-performed" as const, execution: "not-performed" as const, migration: "not-performed" as const };
}
