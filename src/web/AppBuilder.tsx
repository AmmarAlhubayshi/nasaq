import { useRef, useState } from "react";
import { taskAppExample } from "../build/spec.ts";
import type { AppPreview } from "../build/preview.ts";
import { api } from "./api.ts";
import type { IntentDraft } from "../server/intent-draft.ts";
import type { AppSpec } from "../build/spec.ts";

export function AppBuilder() {
  const [source, setSource] = useState(JSON.stringify(taskAppExample, null, 2));
  const [format, setFormat] = useState("json");
  const [preview, setPreview] = useState<AppPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [intent, setIntent] = useState("");
  const [candidate, setCandidate] = useState<AppSpec | null>(null);
  const [draft, setDraft] = useState<IntentDraft | null>(null);
  const revision = useRef(0);
  const exportSpec = () => {
    if (!preview) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(preview.spec, null, 2) + "\n"], {
        type: "application/json",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "app-spec.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const invalidate = () => {
    revision.current++;
    setPreview(null);
    setError("");
    setCandidate(null);
    setDraft(null);
  };
  const understand = async (engine = "local-rules") => {
    const current = revision.current;
    setBusy(true);
    setError("");
    setCandidate(null);
    setDraft(null);
    try {
      const result = await api<IntentDraft>("intent/draft", { intent, engine });
      if (current !== revision.current) return;
      setDraft(result);
      if (result.candidate?.kind === "app") setCandidate(result.candidate.spec);
      else
        setError(
          result.candidate === null
            ? result.message
            : "هذا طلب ربط؛ افتح مساحة الربط لاقتراحه.",
        );
    } catch (cause) {
      if (current === revision.current)
        setError(cause instanceof Error ? cause.message : "تعذر فهم الطلب.");
    } finally {
      setBusy(false);
    }
  };
  const review = async () => {
    const current = revision.current;
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      const result = await api<AppPreview>("apps/preview", { source, format });
      if (current === revision.current) setPreview(result);
    } catch (cause) {
      if (current === revision.current)
        setError(cause instanceof Error ? cause.message : "تعذرت المعاينة.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="app-builder">
      <label htmlFor="app-intent">اكتب ما تريد بكلمات بسيطة</label>
      <input
        id="app-intent"
        maxLength={2000}
        value={intent}
        placeholder={'أنشئ تطبيق مهام باسم "مشروعي"'}
        onChange={(event) => {
          invalidate();
          setIntent(event.target.value);
        }}
      />
      <p>
        القواعد المحلية لا تحتاج نموذجًا. زر AI يستخدم Ollama على جهازك
        (qwen3.5:4b) لوصف الطلب فقط. لا يُعتمد المقترح أو يُشغّل قبل مراجعتك.
      </p>
      <button
        className="button secondary"
        disabled={busy || !intent.trim()}
        onClick={() => void understand()}
      >
        فهم الطلب
      </button>
      <button
        className="button secondary"
        disabled={busy || !intent.trim()}
        onClick={() => void understand("local-ai")}
      >
        {
          "\u0641\u0647\u0645 \u0628\u0627\u0633\u062a\u062e\u062f\u0627\u0645 AI \u0627\u0644\u0645\u062d\u0644\u064a"
        }
      </button>
      {draft && (
        <details className="intent-draft-review" open>
          <summary>مراجعة فهم الطلب</summary>
          <p>
            الطلب الأصلي — مرجع نصي واحد، وليس استخراجًا آليًا لكل المتطلبات:
          </p>
          <blockquote>{draft.originalIntent}</blockquote>
          <p>
            تغطية المتطلبات والتعارضات: لم تُقيّم. التنفيذ: لم يبدأ. الموافقة
            على التشغيل: غير ممنوحة.
          </p>
          <p>
            {draft.assessment.candidateStructure === "passed"
              ? "بنية المقترح اجتازت التحقق؛ هذا لا يثبت تحقيق كل ما طلبته."
              : "لا يوجد مقترح صالح للاعتماد؛ راجع سبب الرفض أو سؤال التوضيح."}
          </p>
          {draft.assumptions.length > 0 && (
            <>
              <h3>افتراضات القالب</h3>
              <ul>
                {draft.assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
          <h3>القيود</h3>
          <ul>
            {draft.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {draft.components.length > 0 && (
            <>
              <h3>المكونات من السجل الفعلي — جاهزية التشغيل لم تُفحص هنا</h3>
              <ul>
                {draft.components.map((item, index) => (
                  <li key={index}>
                    <code dir="ltr">
                      {item.language}/{item.id}@{item.version}: {item.input}@
                      {item.inputVersion} → {item.output}@{item.outputVersion}
                    </code>
                  </li>
                ))}
              </ul>
            </>
          )}
          {draft.acceptance.length > 0 && (
            <>
              <h3>معايير القبول — لم تُختبر</h3>
              <ul>
                {draft.acceptance.map((item) => (
                  <li key={item.id}>
                    <code>{item.id}</code> — لم يُختبر
                  </li>
                ))}
              </ul>
            </>
          )}
          <details>
            <summary>مصدر المسودة وحدود الدليل</summary>
            <p>
              المصدر: {draft.producer.mode}. المسودة استجابة مؤقتة؛ لا سجل تعلم
              جديد. البصمة تربط محتوى المسودة، وليست قفلًا لبيئة التنفيذ أو
              إذنًا للتشغيل.
            </p>
            <code className="draft-hash" dir="ltr">
              {draft.contentHash}
            </code>
          </details>
        </details>
      )}
      {candidate && (
        <section aria-label="اقتراح المواصفة">
          <h2>{candidate.app.title}</h2>
          <p>
            مهام محلية مع عنوان وحالة إنجاز وحفظ SQLite. لا حسابات أو مزامنة.
          </p>
          <button
            className="button primary"
            onClick={() => {
              invalidate();
              setSource(JSON.stringify(candidate, null, 2));
              setFormat("json");
            }}
          >
            اعتماد المواصفة للمراجعة
          </button>
        </section>
      )}
      <p>
        قالب مهام محلي بعناوين وحالة إنجاز وSQLite. هذه معاينة فقط: لا كتابة
        ملفات، ولا تثبيت حزم أو تشغيل كود. البرامج الحرة والنماذج الأخرى غير
        مدعومة بعد.
      </p>
      <details>
        <summary>المواصفة المتقدمة — اختياري</summary>
        <div className="app-spec-editor">
          <label htmlFor="app-format">صيغة المواصفة</label>
          <select
            id="app-format"
            value={format}
            onChange={(event) => {
              invalidate();
              setFormat(event.target.value);
            }}
          >
            <option value="json">JSON</option>
            <option value="nasq">نسق app</option>
          </select>
          <label htmlFor="app-source">مواصفة التطبيق</label>
          <textarea
            id="app-source"
            dir="ltr"
            spellCheck={false}
            maxLength={32768}
            value={source}
            onChange={(event) => {
              invalidate();
              setSource(event.target.value);
            }}
          />
        </div>
      </details>
      <button
        className="button primary"
        disabled={busy || !source.trim()}
        onClick={() => void review()}
      >
        {busy ? "جارٍ فحص المواصفة…" : "معاينة خطة التطبيق"}
      </button>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite" aria-busy={busy}>
        {preview && (
          <section aria-label="خطة التطبيق">
            <h2>{preview.spec.app.title}</h2>
            <p>
              قالب {preview.spec.blueprint} ·{" "}
              {preview.manifest.files.length + 1} ملفًا، يشمل ملف البيان نفسه.
              لم تُشغّل اختبارات التطبيق.
            </p>
            <details>
              <summary>المواصفة المعتمدة</summary>
              <pre dir="ltr">{JSON.stringify(preview.spec, null, 2)}</pre>
            </details>
            <h3>خطة الملفات</h3>
            <p>
              البصمات أدناه لملفات المحتوى؛ البيان يسردها ولا يتضمن بصمة لنفسه.
            </p>
            <ul className="app-plan-files" dir="ltr">
              {preview.manifest.files.map((file) => (
                <li key={file.path}>
                  <code>{file.path}</code>
                  <span>{file.bytes} bytes</span>
                  <code className="file-hash">{file.sha256}</code>
                </li>
              ))}
              <li>
                <code>nasaq.manifest.json</code>
                <span>بيان التوليد</span>
              </li>
            </ul>
            <h3>معايير القبول — لم تُختبر</h3>
            <ul>
              {preview.manifest.acceptance.map((item) => (
                <li key={item.id}>
                  <code>{item.id}</code> — لم يُختبر
                </li>
              ))}
            </ul>
            <h3>التوليد عبر الطرفية</h3>
            <button className="button secondary" onClick={exportSpec}>
              تنزيل المواصفة المعتمدة
            </button>
            <p>
              ضع ملف app-spec.json المنزّل في مجلد نسق، ثم نفّذ الأمر من ذلك
              المجلد. اختر مجلد إخراج جديدًا داخل مجلد أب موجود؛ الأمر يرفض
              الكتابة فوق مجلد قائم.
            </p>
            <pre dir="ltr">
              npm run nasaq -- build-app app-spec.json --out generated/new-tasks
            </pre>
          </section>
        )}
      </div>
    </section>
  );
}
