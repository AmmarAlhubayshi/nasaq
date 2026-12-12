import { useRef, useState } from "react";
import { formatSource, renameVariable, ToolingError } from "../core/tooling.ts";
import { toolingMessage } from "./tooling-messages.ts";
import type { SourceSnapshot } from "../editor/analysis.ts";

export function LanguageTools({ snapshot, source, onChange, onSelect, disabled }: {
  snapshot: SourceSnapshot | null;
  source: string; onChange: (value: string) => void;
  onSelect: (start: number, end: number) => void; disabled?: boolean;
}) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [renameError, setRenameError] = useState("");
  const [preview, setPreview] = useState<{ before: string; after: string; title: string; kind: "format" | "rename" } | null>(null);
  const formatButton = useRef<HTMLButtonElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const toolsElement = useRef<HTMLDetailsElement>(null);
  const [undo, setUndo] = useState<{ before: string; after: string } | null>(null);
  const tools = snapshot ?? { symbols: [], issues: [], members: [], types: new Map<string, string>(), error: "انتظر نتيجة تحليل حديثة أو أعد التحليل." };
  const symbol = tools.symbols.find(s => s.name === selected) ?? tools.symbols[0];
  const currentPreview = preview?.before === source ? preview : null;
  const focusSource = () => requestAnimationFrame(() => onSelect(0, 0));
  function restoreTrigger(kind: "format" | "rename") {
    requestAnimationFrame(() => {
      const button = kind === "format" ? formatButton.current : renameButton.current;
      if (button && !button.disabled) button.focus();
      else toolsElement.current?.querySelector("summary")?.focus();
    });
  }
  function prepare(kind: "format" | "rename") {
    setRenameError("");
    try {
      const after = kind === "format" ? formatSource(source) : renameVariable(source, symbol!.definition.start, name).text;
      setPreview(after === source ? null : { before: source, after, kind, title: kind === "format" ? "التنسيق" : "إعادة التسمية" });
      setMessage(after === source ? "المصدر لا يحتاج تعديلًا." : "راجع المعاينة ثم طبّق التعديل. لم يُشغّل أي مكوّن.");
    } catch (error) {
      setPreview(null);
      if (error instanceof ToolingError && error.code === "NAME_CONFLICT") {
        setRenameError(toolingMessage(error));
        setMessage("تعذّرت إعادة التسمية؛ راجع الاسم الجديد.");
      } else setMessage(toolingMessage(error));
    }
  }
  return <details ref={toolsElement} className="language-tools" dir="rtl">
    <summary>أدوات اللغة · تنسيق ورموز وإعادة تسمية</summary>
    <div className="language-tools-body">
      <p>أدوات محلية للمصدر الحالي؛ لا تشغّل المكونات.</p>
      <div className="language-tools-actions">
        <button ref={formatButton} type="button" disabled={disabled || !!tools.error} onClick={() => prepare("format")}>معاينة التنسيق</button>
        <button type="button" disabled={disabled || !undo || undo.after !== source} onClick={() => {
          if (undo?.after === source) { onChange(undo.before); setUndo(null); setPreview(null); setMessage("أُعيد المصدر السابق."); focusSource(); }
        }}>تراجع عن تعديل الأدوات</button>
      </div>
      {tools.error ? <p>{snapshot ? "أصلح الصياغة لعرض الرموز: " : ""}{tools.error}</p> : <>
        <div className="language-tools-actions">
          <label>المتغير <select aria-label="متغير أدوات اللغة" value={symbol?.name ?? ""} disabled={disabled} onChange={event => { setSelected(event.target.value); setPreview(null); }}>
            {tools.symbols.map(s => <option key={s.definition.start} value={s.name}>{s.name}</option>)}
          </select></label>
          <button type="button" disabled={disabled || !symbol} onClick={() => symbol && onSelect(symbol.definition.start, symbol.definition.end)}>انتقل إلى التعريف</button>
          <label>الاسم الجديد <input aria-label="الاسم الجديد للمتغير" aria-invalid={!!renameError} aria-describedby={renameError ? "rename-variable-error" : undefined} dir="ltr" value={name} disabled={disabled} maxLength={128} onChange={event => { setName(event.target.value); setRenameError(""); setPreview(null); }} /></label>
          <button ref={renameButton} type="button" disabled={disabled || !symbol || !name} onClick={() => prepare("rename")}>معاينة إعادة التسمية</button>
        </div>
        {renameError && <p id="rename-variable-error" className="error-text">{renameError}</p>}
        {symbol && <p>النوع: <code>{tools.types.get(symbol.name) ?? "غير محسوم"}</code> · الاستخدامات: {symbol.references.length}</p>}
        <div className="language-tools-actions">{symbol?.references.map((span, i) => <button type="button" key={span.start} disabled={disabled} onClick={() => onSelect(span.start, span.end)}>استخدام {i + 1} · سطر {span.startLine}</button>)}</div>
        <ul>{tools.issues.map((issue, i) => <li key={i}>{issue.code} · {issue.message}</li>)}</ul>
        <p>طرق المكونات المسجلة، للمرجع فقط:</p>
        <ul>{tools.members.map((member, index) => <li key={`${member.alias}:${index}`}><code dir="ltr">{member.alias}.{member.label} ({member.input} → {member.output}) @{member.version}</code></li>)}</ul>
      </>}
      <p role="status">{message}</p>
      {currentPreview && <section aria-label="معاينة تعديل المصدر">
        <h4>{currentPreview.title}</h4>
        <pre dir="ltr">{currentPreview.after}</pre>
        <div className="language-tools-actions">
          <button type="button" disabled={disabled} onClick={() => {
            setUndo({ before: source, after: currentPreview.after }); onChange(currentPreview.after); setPreview(null); setMessage("طُبّق التعديل. نتائج التشغيل السابقة تحتاج إعادة فحص.");
            focusSource();
          }}>تطبيق تعديل المصدر</button>
          <button type="button" onClick={() => { setPreview(null); restoreTrigger(currentPreview.kind); }}>إلغاء المعاينة</button>
        </div>
      </section>}
    </div>
  </details>;
}
