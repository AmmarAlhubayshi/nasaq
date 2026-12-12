import { taskAppExample, type AppSpec } from "../build/spec.ts";
import { validateAppSpec } from "../build/validate-spec.ts";

export type IntentResult =
  | {
      status: "supported";
      mode: "local-rules" | "local-ai";
      target: "flow";
      exampleId: "pipeline" | "checkout" | "six-languages";
      summary: string;
    }
  | {
      status: "supported";
      mode: "local-rules" | "local-ai";
      target: "app";
      spec: AppSpec;
      summary: string;
    }
  | {
      status: "clarify" | "unsupported";
      mode: "local-rules" | "local-ai";
      message: string;
    };

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!؟?]+$/, "")
    .trim();

/** An intentionally bounded command vocabulary. Never drops unmatched clauses. */
export function interpretIntent(input: unknown): IntentResult {
  if (typeof input !== "string" || !input.trim() || input.length > 2000)
    throw new Error("اكتب طلبًا من حرف واحد وحتى 2000 حرف.");
  const raw = input.trim();
  const named = /^(.*?)\s+(?:باسم|named)\s+"([^"\n]{1,80})"\s*[.!؟?]*$/iu.exec(
    raw,
  );
  const text = normalize(named ? named[1] : raw);
  const tasks =
    /^(?:(?:انشئ|ابن|ابني|اصنع) )?تطبيق مهام$|^(?:create|build) (?:a )?task app$|^task app$/;
  if (tasks.test(text)) {
    const spec = structuredClone(taskAppExample);
    if (named) spec.app.title = named[2];
    const validated = validateAppSpec(spec);
    if (!validated.spec)
      return {
        status: "clarify",
        mode: "local-rules",
        message: "اختر اسمًا واضحًا للتطبيق من 1 إلى 80 حرفًا دون محارف تحكم.",
      };
    return {
      status: "supported",
      mode: "local-rules",
      target: "app",
      spec: validated.spec,
      summary:
        "تطبيق مهام محلي: عنوان وحالة إنجاز وحفظ SQLite، دون حسابات أو مزامنة.",
    };
  }
  if (
    !named &&
    /^(?:اربط اللغات الخمس|اربط خمس لغات|جسر اللغات الخمس|connect (?:the )?five languages)$/.test(
      text,
    )
  )
    return {
      status: "supported",
      mode: "local-rules",
      target: "flow",
      exampleId: "pipeline",
      summary:
        "ربط المكونات المرفقة من TypeScript وJavaScript وC وC++ وPython.",
    };
  if (
    !named &&
    /^(?:تجهيز طلب|جهز طلب|انشئ ايصال|create (?:a )?receipt|checkout)$/.test(
      text,
    )
  )
    return {
      status: "supported",
      mode: "local-rules",
      target: "flow",
      exampleId: "checkout",
      summary: "قالب تجهيز طلب توضيحي، وليس نظام دفع.",
    };
  if (
    /^(?:ابن|ابني|انشئ|اصنع|اريد|احتاج)?\s*(?:تطبيقا?|برنامجا?|مشروع|app|program)$/.test(
      text,
    ) ||
    /^(?:اربط|connect)$/.test(text)
  )
    return {
      status: "clarify",
      mode: "local-rules",
      message:
        "ما الذي تريده؟ مثال مدعوم: «أنشئ تطبيق مهام» أو «اربط اللغات الخمس».",
    };
  return {
    status: "unsupported",
    mode: "local-rules",
    message:
      "الطلب غير مدعوم بالكامل؛ لن نتجاهل متطلباته الإضافية. جرّب «أنشئ تطبيق مهام» أو «اربط اللغات الخمس». الطلبات الحرة تحتاج مزود ذكاء اصطناعي غير موصول في هذا الإصدار.",
  };
}
