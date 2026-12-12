import { ArrowLeft, CircleHelp, GitBranch } from "lucide-react";

export function GuideView({ onTryExample }: { onTryExample: () => void }) {
  return (
    <section className="guide">
      <div className="guide-intro">
        <span className="guide-symbol">
          <GitBranch size={32} />
        </span>
        <h2>برنامج واحد، وقدرات من خمس لغات.</h2>
        <p>
          نسق هنا لغة تنسيق صغيرة تعمل على مكونات مرفقة. ابدأ بمثال،
          غيّر مدخلاته، وافحص ما يعبر بين اللغات.
        </p>
      </div>
      <ol>
        <li>
          <h3>اختر مثالًا</h3>
          <p>
            «تجهيز طلب» يربط TypeScript وPython وJavaScript. «جسر اللغات
            الخمس» يضيف مكوّني C وC++ أصليين.
          </p>
        </li>
        <li>
          <h3>راجع المصدر والمدخل</h3>
          <p>
            تعلن use المكوّنات، وتربط let النتائج بالاستدعاء التالي، أو
            استخدم {"|>"} لتمرير الناتج مباشرةً دون تسمية متغير لكل
            خطوة. العقود مسجلة مسبقًا، وليست أنواعًا تستنتجها النماذج.
          </p>
          <pre dir="ltr">
            {
              'use c "scale" as scale\n\nflow double(input: NumberValue) {\n  return input |> scale.double\n}'
            }
          </pre>
        </li>
        <li>
          <h3>افحص ثم شغّل</h3>
          <p>
            «فحص العقود» يتحقق من الصياغة والأنواع والمدخلات. «تشغيل
            المسار» يستدعي المكونات فعليًا ويفحص مخرجاتها.
          </p>
        </li>
        <li>
          <h3>راجع النتيجة ودليلها</h3>
          <p>
            افتح سجل التنفيذ لرؤية مدخل ومخرج كل خطوة. يمكنك تصدير
            المصدر أو تقرير التشغيل؛ التقرير يحتوي بياناتك التجريبية.
          </p>
        </li>
      </ol>
      <div className="banner warning-banner">
        <CircleHelp size={20} />
        <span>
          لا يوجد توليد كود حر أو وكلاء LLM في النسخة الحالية. اقتراح
          المسار يستخدم قوالب معلنة. دعم لغات أو مكتبات أخرى يحتاج
          محوّلات موثوقة إضافية.
        </span>
      </div>
      <button
        className="button primary"
        onClick={onTryExample}
      >
        جرّب جسر اللغات الخمس
        <ArrowLeft size={16} />
      </button>
    </section>
  );
}
