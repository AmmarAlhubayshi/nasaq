import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { LanguageTools } from "./LanguageTools.tsx";
import { completeAt, type MemberSuggestion } from "../core/completion.ts";
import type { SourceSnapshot } from "../editor/analysis.ts";
import { indentSource } from "./indent.ts";

function highlight(source: string) {
  return source
    .split(
      /(\/\/[^\n]*|#[^\n]*|"[^"\n]*"|\|>|\b(?:use|as|def|flow|let|await|return)\b|\b(?:Order|Quote|NumberValue|Assessment|NumberReport|Receipt)\b)/g,
    )
    .map((token, index) => {
      const style =
        token.startsWith("//") || token.startsWith("#")
          ? "comment"
          : token.startsWith('"')
            ? "string"
            : /^(use|as|def|flow|let|await|return|\|>)$/.test(token)
              ? "keyword"
              : /^(Order|Quote|NumberValue|Assessment|NumberReport|Receipt)$/.test(
                    token,
                  )
                ? "type"
                : undefined;
      return (
        <span key={index} className={style}>
          {token}
        </span>
      );
    });
}

export function CodeEditor({
  snapshot,
  value,
  onChange,
  disabled,
}: {
  snapshot: SourceSnapshot | null;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const preview = useRef<HTMLPreElement>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const [indentWithTab, setIndentWithTab] = useState(false);
  const [leaveWithTab, setLeaveWithTab] = useState(false);
  const highlighted = useMemo(() => highlight(value), [value]);
  const lineNumbers = useMemo(() => value.split("\n").map((_, i) => <div key={i}>{i + 1}</div>), [value]);
  const [completion, setCompletion] = useState<{ source: string; offset: number; items: MemberSuggestion[] } | null>(null);
  const suggestions = !disabled && completion?.source === value ? completion.items : [];
  function refreshCompletion(element: HTMLTextAreaElement) {
    if (element.selectionStart !== element.selectionEnd) { setCompletion(null); return; }
    setCompletion({ source: element.value, offset: element.selectionStart, items: completeAt(element.value, element.selectionStart) });
  }
  function accept(item: MemberSuggestion) {
    if (!completion || completion.source !== value || disabled) return;
    const element = editor.current;
    if (!element || element.selectionStart !== completion.offset || element.selectionEnd !== completion.offset) { setCompletion(null); return; }
    onChange(value.slice(0, item.start) + item.text + value.slice(item.end));
    setCompletion(null);
    requestAnimationFrame(() => { element.focus(); element.setSelectionRange(item.start + item.text.length, item.start + item.text.length); });
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") { setCompletion(null); setLeaveWithTab(true); return; }
    if (event.key === " " && event.ctrlKey) { event.preventDefault(); refreshCompletion(event.currentTarget); return; }
    if (event.key === "Enter" && suggestions.length) { event.preventDefault(); accept(suggestions[0]); return; }
    const explicitIndent = event.ctrlKey && !event.altKey && !event.metaKey && event.key === "]";
    if (!explicitIndent && (event.key !== "Tab" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)) return;
    if (!explicitIndent && (!indentWithTab || leaveWithTab)) { setLeaveWithTab(false); return; }
    event.preventDefault();
    const element = event.currentTarget,
      start = element.selectionStart,
      end = element.selectionEnd;
    const edit = indentSource(value, start, end);
    onChange(edit.text);
    requestAnimationFrame(() => {
      if (editor.current)
        editor.current.setSelectionRange(edit.start, edit.end);
    });
  };
  return (
    <>
    <LanguageTools snapshot={snapshot} source={value} onChange={onChange} disabled={disabled || !snapshot} onSelect={(start, end) => {
      editor.current?.focus();
      editor.current?.setSelectionRange(start, end);
    }} />
    <div className="code-editor" dir="ltr">
      <div className="line-numbers" ref={numbers} aria-hidden="true">
        {lineNumbers}
      </div>
      <div className="code-surface">
        <pre ref={preview} aria-hidden="true">
          <code>
            {highlighted}
            {"\n"}
          </code>
        </pre>
        <textarea
          ref={editor}
          aria-label="مصدر لغة نسق"
          aria-invalid={snapshot ? !snapshot.analysis.valid : undefined}
          value={value}
          onChange={(event) => { onChange(event.target.value); refreshCompletion(event.target); }}
          onSelect={(event) => refreshCompletion(event.currentTarget)}
          onBlur={event => { setLeaveWithTab(false); if (!(event.relatedTarget instanceof Element) || !event.relatedTarget.closest(".completion-strip")) setCompletion(null); }}
          aria-describedby="nasaq-completion-help nasaq-source-error"
          disabled={disabled}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          onKeyDown={onKeyDown}
          onScroll={(event) => {
            if (preview.current) {
              preview.current.scrollTop = event.currentTarget.scrollTop;
              preview.current.scrollLeft = event.currentTarget.scrollLeft;
            }
            if (numbers.current)
              numbers.current.scrollTop = event.currentTarget.scrollTop;
          }}
        />
      </div>
    </div>
    <div className="completion-strip" dir="rtl">
      <span id="nasaq-source-error" className="sr-only">{snapshot?.analysis.diagnostics.find(issue => issue.severity === "error")?.message ?? ""}</span>
      <label className="indent-option"><input type="checkbox" checked={indentWithTab} disabled={disabled} onChange={event => setIndentWithTab(event.target.checked)} />استخدام Tab للإزاحة</label>
      <span id="nasaq-completion-help"><kbd dir="ltr">Tab</kbd> للتنقل · <kbd dir="ltr">Ctrl+]</kbd> لأربع مسافات · عند تفعيل الإزاحة: <kbd dir="ltr">Esc</kbd> ثم <kbd dir="ltr">Tab</kbd> للخروج. الإكمال: <kbd dir="ltr">Ctrl+Space</kbd>، و<kbd dir="ltr">Enter</kbd> للإدراج.</span>
      <span className="sr-only" aria-live="polite">{leaveWithTab ? "ضغطة Tab التالية تنقل التركيز خارج المحرر." : ""}</span>
      {suggestions.map(item => <button type="button" key={item.label} onMouseDown={event => event.preventDefault()} onClick={() => accept(item)}><code dir="ltr">{item.label} · {item.input} → {item.output}</code></button>)}
      <span role="status" className="sr-only">{suggestions.length ? `اقتراح متاح: ${suggestions[0].label}` : ""}</span>
    </div>
    </>
  );
}
