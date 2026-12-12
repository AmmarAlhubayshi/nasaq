import type { Analysis, RoleReport, Trace } from "../core/types.ts";

export const roleDefinitions = [
  {
    id: "coordinator",
    name: "منسّق العمل",
    description: "تحديد الخطوات والاعتماديات وحدود المهمة.",
  },
  {
    id: "intent",
    name: "فهم المقصود",
    description: "تحويل المقصود إلى مواصفة ومعايير قبول.",
  },
  {
    id: "knowledge",
    name: "معرفة المشروع",
    description: "تحديد المكونات والعقود ذات الصلة.",
  },
  {
    id: "architect",
    name: "معماري الربط",
    description: "التحقق من توافق العقود عبر اللغات.",
  },
  {
    id: "builder",
    name: "التنفيذ",
    description: "تنفيذ الخطة المعتمدة ضمن السجل الموثوق.",
  },
  {
    id: "verifier",
    name: "التحقق والاختبار",
    description: "فحص البيانات الفعلية عند كل حد.",
  },
  {
    id: "security",
    name: "الأمن والخصوصية",
    description: "مراجعة الصلاحيات وحدود الثقة.",
  },
  {
    id: "reviewer",
    name: "مراجع الجودة",
    description: "مراجعة التشخيصات والقيود المتبقية.",
  },
];

export function buildRoleReports(
  analysis: Analysis,
  trace: Trace[] = [],
): RoleReport[] {
  const complete =
    analysis.valid &&
    trace.length === analysis.steps.length &&
    trace.every((step) => step.status === "passed");
  const states: Array<Pick<RoleReport, "status" | "detail">> = [
    {
      status: analysis.valid ? "passed" : "blocked",
      detail: analysis.valid
        ? `خطة محددة من ${analysis.steps.length} خطوات، بحد أقصى 24.`
        : "أصلح أخطاء المصدر أو العقود قبل التنفيذ.",
    },
    {
      status: "limited",
      detail:
        "تقرير هذا الدور فحص حتمي للمصدر؛ فهم AI الاختياري في المصنع منفصل ولا يحوّل الأدوار إلى وكلاء LLM.",
    },
    {
      status: "limited",
      detail: "السياق هو سجل المكونات المرفق؛ لا يفحص مستودعات خارجية.",
    },
    {
      status: analysis.valid ? "passed" : "blocked",
      detail: analysis.valid
        ? "عقود الاستدعاءات والمراجع متوافقة اسميًا."
        : "يوجد تعارض يمنع بناء مسار صالح.",
    },
    {
      status: complete ? "passed" : "limited",
      detail: complete
        ? "نُفّذت جميع المكونات وأُعيدت نتائج فعلية."
        : "لا يوجد تشغيل ناجح كامل مرتبط بهذه النسخة.",
    },
    {
      status: complete ? "passed" : "limited",
      detail: complete
        ? "فُحصت عقود المدخلات والمخرجات لكل خطوة؛ هذا ليس إثبات صحة أو تغطية اختبارات شاملة."
        : "فحص ساكن فقط؛ لم يكتمل التحقق من بيانات التشغيل.",
    },
    {
      status: "limited",
      detail:
        "سجل ثابت، دون shell، ومهلة وحد مخرجات. لا يوجد عزل نظام تشغيل أو تدقيق أمني شامل.",
    },
    {
      status: "limited",
      detail: `${analysis.diagnostics.length} تشخيصات. مراجعة آلية محدودة؛ لا يوجد مراجع LLM موصول.`,
    },
  ];
  return roleDefinitions.map((role, index) => ({
    id: role.id,
    name: role.name,
    mode: "local-check",
    ...states[index],
  }));
}
