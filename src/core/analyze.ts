import { parse, type ParseResult } from "./parser.ts";
import { findComponent, schemas, validateData } from "./registry.ts";
import type { Analysis, Component, Diagnostic } from "./types.ts";
import type { SourceSpan } from "./source.ts";

export function analyze(source: string, input?: unknown): Analysis {
  return analyzeWithSyntax(source, input).analysis;
}
/** One source parse shared with read-only tooling; never accepts a supplied AST. */
export function analyzeWithSyntax(source: string, input?: unknown) {
  const parsed = parse(source);
  return { parsed, analysis: analyzeParsed(parsed, input) };
}
function analyzeParsed(parsed: ParseResult, input?: unknown): Analysis {
  if (!parsed.program)
    return {
      valid: false,
      diagnostics: parsed.diagnostics,
      program: null,
      steps: [],
      outputType: null,
    };
  const program = parsed.program;
  const diagnostics: Diagnostic[] = [];
  const error = (
    line: number,
    code: string,
    message: string,
    span?: SourceSpan,
  ) =>
    diagnostics.push({
      line: span?.startLine ?? line,
      code,
      message,
      severity: "error",
      span,
      category: ["TYPE_MISMATCH", "RETURN_TYPE_MISMATCH", "UNKNOWN_TYPE", "INPUT_CONTRACT"].includes(
        code,
      )
        ? "type"
        : ["UNKNOWN_COMPONENT", "UNKNOWN_ALIAS", "UNKNOWN_METHOD"].includes(
              code,
            )
          ? "component"
          : "semantic",
    });
  const bindings = new Map<string, Component>();
  for (const [index, item] of program.imports.entries()) {
    const span = parsed.locations?.imports[index];
    const component = findComponent(item.language, item.component);
    if (bindings.has(item.alias))
      error(
        item.line,
        "DUPLICATE_ALIAS",
        `اسم الاستيراد مكرر: ${item.alias}`,
        span,
      );
    if (!component)
      error(
        item.line,
        "UNKNOWN_COMPONENT",
        `المكوّن ${item.language}/${item.component} أو إصداره خارج السجل الموثوق. استخدم نسخة متاحة محددة مثل name@1.0.0.`,
        span,
      );
    else bindings.set(item.alias, component);
  }
  const symbols = new Map<string, string>([
    [program.parameter, program.inputType],
  ]);
  if (!Object.hasOwn(schemas, program.inputType))
    error(
      1,
      "UNKNOWN_TYPE",
      `عقد غير معروف: ${program.inputType}`,
      parsed.locations?.parameter,
    );
  else if (input !== undefined)
    for (const issue of validateData(input, program.inputType))
      error(1, "INPUT_CONTRACT", issue, parsed.locations?.parameter);
  const steps: Analysis["steps"] = [];
  for (const [index, step] of program.steps.entries()) {
    const span = parsed.locations?.steps[index];
    const component = bindings.get(step.alias);
    if (symbols.has(step.variable))
      error(
        step.line,
        "DUPLICATE_VARIABLE",
        `المتغير معلن مسبقًا: ${step.variable}`,
        span,
      );
    if (!component) {
      error(
        step.line,
        "UNKNOWN_ALIAS",
        `استيراد غير معروف: ${step.alias}`,
        span,
      );
      continue;
    }
    if (component.method !== step.method)
      error(
        step.line,
        "UNKNOWN_METHOD",
        `الدالة المتاحة هي ${step.alias}.${component.method}`,
        span,
      );
    const inputType = symbols.get(step.argument);
    if (!inputType)
      error(
        step.line,
        "UNKNOWN_VARIABLE",
        `متغير غير معروف أو لم يُعلن بعد: ${step.argument}`,
        span,
      );
    else if (inputType !== component.input)
      error(
        step.line,
        "TYPE_MISMATCH",
        `${step.alias}.${step.method} يتوقع ${component.input}، لكن ${step.argument} من نوع ${inputType}.`,
        span,
      );
    symbols.set(step.variable, component.output);
    steps.push({
      ...step,
      component,
      inputType: component.input,
      outputType: component.output,
    });
  }
  if (!symbols.has(program.returns))
    error(
      1,
      "UNKNOWN_RETURN",
      `قيمة الإرجاع غير معرّفة: ${program.returns}`,
      parsed.locations?.returns,
    );
  if (program.declaredOutputType) {
    const span = parsed.locations?.outputType;
    if (!Object.hasOwn(schemas, program.declaredOutputType))
      error(span?.startLine ?? 1, "UNKNOWN_TYPE", `عقد خرج غير معروف: ${program.declaredOutputType}`, span);
    else if (symbols.has(program.returns) && symbols.get(program.returns) !== program.declaredOutputType)
      error(span?.startLine ?? 1, "RETURN_TYPE_MISMATCH", `عقد الخرج المعلن ${program.declaredOutputType} لا يطابق الناتج ${symbols.get(program.returns)}.`, span);
  }
  for (const [index, item] of program.imports.entries())
    if (!program.steps.some((step) => step.alias === item.alias))
      diagnostics.push({
        line: item.line,
        code: "UNUSED_IMPORT",
        severity: "warning",
        message: `استيراد غير مستخدم: ${item.alias}`,
        span: parsed.locations?.imports[index],
        category: "semantic",
      });
  return {
    valid: !diagnostics.some((issue) => issue.severity === "error"),
    diagnostics,
    program,
    steps,
    outputType: symbols.get(program.returns) ?? null,
  };
}
