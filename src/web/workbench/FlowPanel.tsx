import { ArrowDown, Braces, Check, CheckCheck, ShieldCheck, Workflow, XCircle } from "lucide-react";
import type { Analysis, RunResult } from "../../core/types.ts";
import { LanguageMark } from "./Presentation.tsx";

export function FlowPanel({ analysis, analyzing, stale, runResult }: { analysis: Analysis; analyzing: boolean; stale: boolean; runResult: RunResult | null }) {
  return (
    <section className="flow-panel" aria-label="خريطة المسار">
      <div className="panel-title">
        <span>
          <Workflow size={17} />
          <strong>خريطة الربط</strong>
        </span>
        <span className="quiet-badge">
          {analysis.steps.length} خطوات
        </span>
      </div>
      <div className="flow-subtitle">
        تتبّع البيانات عبر حدود اللغات
      </div>
      <div className="flow-nodes">
        <div className="flow-input">
          <Braces size={15} />
          <code>{analysis.program?.inputType ?? "Input"}</code>
          <span>مدخل</span>
        </div>
        {analysis.steps.map((step, index) => {
          const entry = !stale ? runResult?.trace[index] : null;
          return (
            <div
              className="flow-step"
              key={`${index}-${step.component.id}`}
            >
              <div className="flow-connector">
                <ArrowDown size={13} />
                <span dir="ltr">{step.inputType}</span>
              </div>
              <div
                className={`flow-node ${entry?.status === "passed" ? "node-passed" : entry?.status === "failed" ? "node-failed" : ""}`}
              >
                <LanguageMark language={step.component.language} />
                <div>
                  <strong>{step.component.name}</strong>
                  <code dir="ltr">
                    {step.alias}.{step.method}()
                  </code>
                </div>
                {entry?.status === "passed" ? (
                  <Check size={16} className="mint" />
                ) : entry?.status === "failed" ? (
                  <XCircle size={16} className="red" />
                ) : (
                  <span className="node-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        {analysis.steps.length ? (
          <>
            <div className="flow-connector">
              <ArrowDown size={13} />
              <span dir="ltr">{analysis.outputType}</span>
            </div>
            <div className="flow-output">
              <CheckCheck size={16} />
              <span>مخرج بعقد محدد</span>
            </div>
          </>
        ) : (
          <div className="small-empty">
            {analyzing ? "جارٍ تحليل المصدر…" : "أصلح صياغة المصدر لعرض المسار."}
          </div>
        )}
      </div>
      <div className="flow-note">
        <ShieldCheck size={15} />
        <span>فحص نوعي عند كل نقطة اتصال</span>
      </div>
    </section>
  );
}
