import { Activity, CheckCheck, ChevronDown, CircleHelp, Download, LoaderCircle, RefreshCw, ShieldCheck, Square, Terminal, XCircle } from "lucide-react";
import type { Analysis, RunResult } from "../../core/types.ts";
import type { Busy, ResultTab } from "./model.ts";
import { handleTabKeys } from "../tabs.ts";
import { LanguageMark, Status } from "./Presentation.tsx";

interface ResultsPanelProps {
  analyzing: boolean;
  analysis: Analysis;
  resultTab: ResultTab;
  setResultTab: (tab: ResultTab) => void;
  runResult: RunResult | null;
  busy: Busy;
  connected: boolean;
  stale: boolean;
  inputError: string;
  errors: number;
  unavailableCount: number;
  hasMeta: boolean;
  onVerify: () => void;
  onCancel: () => void;
  onExport: () => void;
}
export function ResultsPanel({
  analyzing,
  analysis, resultTab, setResultTab, runResult, busy, connected, stale,
  inputError, errors, unavailableCount, hasMeta, onVerify, onCancel, onExport,
}: ResultsPanelProps) {
  return (
    <section className="results-panel" aria-label="النتائج والتحقق">
      <div className="results-toolbar">
        <div
          className="result-tabs"
          role="tablist"
          aria-label="نتائج المسار"
          onKeyDown={handleTabKeys}
        >
          <button
            role="tab"
            id="result-tab-output"
            aria-controls="result-tabpanel"
            tabIndex={resultTab === "output" ? 0 : -1}
            aria-selected={resultTab === "output"}
            onClick={() => setResultTab("output")}
          >
            <Terminal size={15} />
            المخرجات
          </button>
          <button
            role="tab"
            id="result-tab-trace"
            aria-controls="result-tabpanel"
            tabIndex={resultTab === "trace" ? 0 : -1}
            aria-selected={resultTab === "trace"}
            onClick={() => setResultTab("trace")}
          >
            <Activity size={15} />
            سجل التنفيذ
            {runResult && (
              <span className="tab-count">
                {runResult.trace.length}
              </span>
            )}
          </button>
          <button
            role="tab"
            id="result-tab-diagnostics"
            aria-controls="result-tabpanel"
            tabIndex={resultTab === "diagnostics" ? 0 : -1}
            aria-selected={resultTab === "diagnostics"}
            onClick={() => setResultTab("diagnostics")}
          >
            <ShieldCheck size={15} />
            التشخيصات
            <span
              className={`tab-count ${errors ? "count-error" : ""}`}
            >
              {errors}
            </span>
          </button>
        </div>
        <button
          className="text-button verify-button"
          disabled={!!busy || !connected}
          onClick={onVerify}
        >
          {busy === "verify" ? (
            <LoaderCircle className="spin" size={15} />
          ) : (
            <CheckCheck size={15} />
          )}
          فحص العقود
        </button>
      </div>
      {stale && (
        <div className="stale-banner">
          <RefreshCw size={14} />
          تغيّر المصدر أو المدخل. النتيجة أدناه تخص النسخة السابقة؛
          أعد التشغيل لتحديثها.
        </div>
      )}
      <div
        className="result-body"
        id="result-tabpanel"
        role="tabpanel"
        aria-labelledby={`result-tab-${resultTab}`}
      >
        {busy === "run" ? (
          <div className="empty-result">
            <LoaderCircle className="spin" size={25} />
            <div>
              <strong>جارٍ تشغيل المكونات الفعلية…</strong>
              <p>تُفحص البيانات قبل كل خطوة وبعدها.</p>
            </div>
            <button
              className="button secondary"
              onClick={onCancel}
            >
              <Square size={13} />
              إلغاء
            </button>
          </div>
        ) : resultTab === "output" ? (
          runResult ? (
            <div className="output-layout">
              <div className="output-summary">
                <Status
                  state={
                    runResult.status === "passed" ? "ok" : "error"
                  }
                >
                  {runResult.status === "passed"
                    ? "اكتمل التشغيل"
                    : "فشل التشغيل"}
                </Status>
                <p>
                  {runResult.status === "passed"
                    ? `${runResult.trace.length} خطوات بعقود متحققة`
                    : runResult.error}
                </p>
                <span className="mono">
                  {runResult.durationMs} ms
                </span>
                <button
                  className="text-button"
                  onClick={onExport}
                >
                  <Download size={14} />
                  تصدير الدليل
                </button>
              </div>
              <pre dir="ltr" className="json-result">
                {JSON.stringify(
                  runResult.output ?? { error: runResult.error },
                  null,
                  2,
                )}
              </pre>
            </div>
          ) : (
            <div className="empty-result">
              <span className="empty-icon">
                <Terminal size={23} />
              </span>
              <div>
                <strong>النتيجة تبدأ من هنا</strong>
                <p>راجع المسار، ثم شغّله لرؤية المخرجات الحقيقية.</p>
              </div>
              <span className="empty-hint">لا يوجد تشغيل بعد</span>
            </div>
          )
        ) : resultTab === "trace" ? (
          runResult?.trace.length ? (
            <div className="trace-list">
              {runResult.trace.map((entry) => (
                <details key={entry.index}>
                  <summary>
                    <LanguageMark language={entry.language} />
                    <code dir="ltr">{entry.component}</code>
                    <span className="trace-contract" dir="ltr">
                      {entry.inputType} → {entry.outputType}
                    </span>
                    <Status
                      state={
                        entry.status === "passed" ? "ok" : "error"
                      }
                    >
                      {entry.status === "passed" ? "نجح" : "فشل"}
                    </Status>
                    <span className="mono">
                      {entry.durationMs} ms
                    </span>
                    <ChevronDown size={14} />
                  </summary>
                  <pre dir="ltr">
                    {JSON.stringify(
                      {
                        input: entry.input,
                        output: entry.output,
                        error: entry.error,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              ))}
            </div>
          ) : (
            <div className="small-empty">
              شغّل المسار لإنشاء سجل فعلي لكل مكوّن.
            </div>
          )
        ) : (
          <div className="diagnostics">
            {inputError && (
              <div className="diagnostic error-text">
                <XCircle size={16} />
                {inputError}
              </div>
            )}
            {analysis.diagnostics.map((issue, index) => (
              <div
                className={`diagnostic ${issue.severity === "error" ? "error-text" : "amber"}`}
                key={index}
              >
                <XCircle size={16} />
                <span>
                  {issue.message}
                  <small>
                    السطر {issue.line}
                    {issue.span
                      ? `، العمود ${issue.span.startColumn}`
                      : ""}{" "}
                    · <code>{issue.code}</code>
                  </small>
                </span>
              </div>
            ))}
            {!analyzing && !errors && !analysis.diagnostics.length && (
              <div className="diagnostic">
                <CheckCheck size={19} className="mint" />
                <span>
                  اجتاز فحص الصياغة والعقود.
                  <small>
                    الفحص الساكن لا يشغّل المكونات ولا يثبت صحة
                    السلوك.
                  </small>
                </span>
              </div>
            )}
            {unavailableCount > 0 && hasMeta && (
              <div className="diagnostic amber">
                <CircleHelp size={17} />
                <span>
                  بعض البيئات غير جاهزة. افتح المكونات والعقود لمعرفة
                  طريقة إعدادها.
                </span>
              </div>
            )}
            {runResult?.error && (
              <div className="diagnostic error-text">
                <XCircle size={16} />
                <span>{runResult.error}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
