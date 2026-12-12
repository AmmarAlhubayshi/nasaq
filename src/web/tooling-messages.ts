import { ToolingError } from "../core/tooling.ts";
const messages: Record<ToolingError["code"], string> = {
  INVALID_EDITS: "تعذّر تجهيز تعديل آمن. أعد المحاولة على المصدر الحالي.",
  INVALID_SYNTAX: "أصلح صياغة المصدر قبل تجهيز التعديل.",
  FORMAT_CHANGED_MEANING: "أُلغي التنسيق لأنه لم يحافظ على معنى البرنامج.",
  FORMAT_SOURCE_LIMIT: "سيجعل التنسيق المصدر أكبر من حد اللغة. قلّل حجمه أو احتفظ بصيغته الحالية؛ لم يُطبّق تعديل.",
  SOURCE_INVALID: "أصلح أخطاء المصدر والعقود قبل إعادة التسمية.",
  NO_VARIABLE: "اختر متغيرًا أو موضع استخدامه أولًا.",
  NAME_CONFLICT: "اختر اسمًا لاتينيًا يبدأ بحرف أو شرطة سفلية، ولا يتعارض مع متغير أو استيراد أو كلمة تستخدمها اللغة.",
  RENAME_INVALID: "أُلغيت إعادة التسمية لأن الناتج لم يجتز فحص اللغة.",
};
export function toolingMessage(error: unknown) {
  if (error instanceof ToolingError) return error.code === "INVALID_SYNTAX" ? error.message : messages[error.code];
  return "تعذّر تجهيز التعديل. راجع المصدر ثم أعد المحاولة.";
}
