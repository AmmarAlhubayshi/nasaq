import { createHash, randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { analyze } from "../core/analyze.ts";
import { validateData } from "../core/registry.ts";
import { executeComponent } from "./runtime.ts";
import { buildRoleReports } from "./roles.ts";
import type { Data, RunResult, Trace } from "../core/types.ts";

export async function run(
  source: string,
  input: unknown,
  signal?: AbortSignal,
): Promise<RunResult> {
  const started = performance.now();
  const deadline = AbortSignal.timeout(15_000);
  const runSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  const analysis = analyze(source, input);
  const trace: Trace[] = [];
  const base = {
    id: randomUUID(),
    sourceHash: createHash("sha256")
      .update(JSON.stringify({ source, input }))
      .digest("hex"),
    startedAt: new Date().toISOString(),
    analysis,
  };
  const finish = (
    status: RunResult["status"],
    output?: Data,
    error?: string,
  ): RunResult => ({
    ...base,
    status,
    output,
    error,
    trace,
    durationMs: Math.round(performance.now() - started),
    roles: buildRoleReports(analysis, trace),
  });
  if (!analysis.valid || !analysis.program)
    return finish(
      "failed",
      undefined,
      "لم يبدأ التنفيذ: أصلح تشخيصات المصدر والعقود.",
    );
  const values = new Map<string, Data>([
    [analysis.program.parameter, input as Data],
  ]);
  for (const [index, step] of analysis.steps.entries()) {
    if (runSignal.aborted)
      return finish(
        "failed",
        undefined,
        deadline.aborted
          ? "تجاوز التدفق المهلة الكلية (15 ثانية)."
          : "أُلغي التشغيل.",
      );
    if (performance.now() - started > 15_000)
      return finish(
        "failed",
        undefined,
        "تجاوز التدفق المهلة الكلية (15 ثانية).",
      );
    const stepInput = values.get(step.argument)!;
    const entry: Trace = {
      index,
      component: `${step.component.id}.${step.component.method}`,
      componentVersion: step.component.version,
      language: step.component.language,
      inputType: step.inputType,
      outputType: step.outputType,
      durationMs: 0,
      input: stepInput,
      status: "failed",
    };
    const stepStarted = performance.now();
    try {
      const inputErrors = validateData(stepInput, step.inputType);
      if (inputErrors.length)
        throw new Error(`عقد المدخل: ${inputErrors.join("؛ ")}`);
      const output = await executeComponent(
        step.component,
        stepInput,
        runSignal,
      );
      const errors = validateData(output, step.outputType);
      if (errors.length) throw new Error(`عقد المخرج: ${errors.join("؛ ")}`);
      entry.output = output as Data;
      entry.status = "passed";
      values.set(step.variable, output as Data);
    } catch (error) {
      entry.error = error instanceof Error ? error.message : "فشل غير معروف";
    }
    entry.durationMs = Math.round(performance.now() - stepStarted);
    trace.push(entry);
    if (entry.status === "failed")
      return finish("failed", undefined, entry.error);
  }
  return finish("passed", values.get(analysis.program.returns));
}
