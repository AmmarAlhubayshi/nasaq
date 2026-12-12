import { Braces, Copy, FileCode2, RotateCcw } from "lucide-react";
import type { Busy, EditorTab } from "./model.ts";
import { handleTabKeys } from "../tabs.ts";
import { CodeEditor } from "../CodeEditor.tsx";
import type { SourceSnapshot } from "../../editor/analysis.ts";

interface EditorPanelProps {
  sourceSnapshot: SourceSnapshot | null;
  analyzing: boolean;
  analysisFailed: boolean;
  retryAnalysis: () => void;
  source: string;
  setSource: (text: string) => void;
  inputText: string;
  setInputText: (text: string) => void;
  editorTab: EditorTab;
  setEditorTab: (tab: EditorTab) => void;
  busy: Busy;
  canUndo: boolean;
  undo: () => void;
  setMessage: (message: string) => void;
  inputError: string;
  errors: number;
  flowName: string;
  inputType: string;
}
export function EditorPanel({
  sourceSnapshot, analyzing, analysisFailed, retryAnalysis,
  source, setSource, inputText, setInputText, editorTab, setEditorTab,
  busy, canUndo, undo, setMessage, inputError, errors, flowName, inputType,
}: EditorPanelProps) {
  return (
    <section className="editor-panel" aria-label="محرر المشروع">
      <div className="panel-toolbar">
        {analysisFailed && <button className="text-button" onClick={retryAnalysis}>إعادة التحليل</button>}
        <div
          className="editor-tabs"
          role="tablist"
          aria-label="ملفات المشروع"
          onKeyDown={handleTabKeys}
        >
          <button
            role="tab"
            id="editor-tab-source"
            aria-controls="editor-tabpanel"
            tabIndex={editorTab === "source" ? 0 : -1}
            aria-selected={editorTab === "source"}
            onClick={() => setEditorTab("source")}
          >
            <FileCode2 size={15} />
            <span dir="ltr">
              {flowName}.nasq
            </span>
            <i className="file-dot" />
          </button>
          <button
            role="tab"
            id="editor-tab-input"
            aria-controls="editor-tabpanel"
            tabIndex={editorTab === "input" ? 0 : -1}
            aria-selected={editorTab === "input"}
            onClick={() => setEditorTab("input")}
          >
            <Braces size={15} />
            <span dir="ltr">input.json</span>
            {inputError && <i className="error-dot" />}
          </button>
        </div>
        <div className="editor-tools">
          <button
            className="icon-button"
            aria-label="التراجع عن تحميل المثال"
            title="استعادة ما قبل تحميل المثال"
            disabled={!canUndo || !!busy}
            onClick={undo}
          >
            <RotateCcw size={15} />
          </button>
          <button
            className="icon-button"
            aria-label="نسخ المصدر"
            title="نسخ المصدر"
            onClick={() => {
              void navigator.clipboard
                .writeText(source)
                .then(() => setMessage("نُسخ المصدر."))
                .catch(() =>
                  setMessage("تعذّر النسخ. استخدم زر التصدير."),
                );
            }}
          >
            <Copy size={15} />
          </button>
        </div>
      </div>
      <div
        id="editor-tabpanel"
        role="tabpanel"
        aria-labelledby={`editor-tab-${editorTab}`}
      >
        {editorTab === "source" ? (
          <CodeEditor
            snapshot={sourceSnapshot}
            value={source}
            onChange={setSource}
            disabled={!!busy}
          />
        ) : (
          <div className="json-editor">
            <label htmlFor="json-input">
              مدخل التدفق · {inputType}
            </label>
            <textarea
              id="json-input"
              aria-label="بيانات الإدخال JSON"
              aria-invalid={!!inputError}
              aria-describedby={inputError ? "json-input-error" : "json-input-help"}
              dir="ltr"
              spellCheck={false}
              value={inputText}
              onChange={(event) => setInputText(event.target.value)}
              disabled={!!busy}
            />
            {inputError ? (
              <p id="json-input-error" className="error-text">{inputError}</p>
            ) : (
              <p id="json-input-help">قيم تجريبية قابلة للتعديل. تُفحص قبل التنفيذ.</p>
            )}
          </div>
        )}
      </div>
      <div className="editor-footer">
        <span dir="ltr">
          <i className="ready-dot" />
          Nasaq <span className="footer-muted">UTF-8</span>
        </span>
        <span>
          {analyzing ? "جارٍ تحليل المصدر…" : errors ? `${errors} أخطاء` : "الصياغة والعقود متوافقة"}
          <span className="footer-muted">
            {source.split("\n").length} سطرًا
          </span>
        </span>
      </div>
    </section>
  );
}
