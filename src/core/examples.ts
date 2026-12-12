export const examples = [
  {
    id: "checkout",
    name: "تجهيز طلب",
    description: "TypeScript → Python → JavaScript",
    input: { customer: "سارة", amount: 240 },
    source: `// تسعير، تقييم، ثم إيصال — بيانات تجريبية\nuse typescript "orders" as pricing\nuse python "risk" as risk\nuse javascript "receipt" as receipt\n\nflow checkout(order: Order) {\n  let quote = await pricing.quote(order)\n  let decision = await risk.assess(quote)\n  let result = await receipt.create(decision)\n  return result\n}`,
  },
  {
    id: "polyglot",
    name: "جسر اللغات الخمس",
    description: "TypeScript → JavaScript → C → C++ → Python",
    input: { customer: "عمر", amount: 120 },
    source: `// خمس لغات تتبادل عقدًا عدديًا واضحًا\nuse typescript "numbers" as numbers\nuse javascript "adjust" as adjust\nuse c "scale" as scale\nuse cpp "clamp" as clamp\nuse python "inspect" as inspect\n\nflow polyglot(order: Order) {\n  let initial = numbers.prepare(order)\n  let adjusted = await adjust.apply(initial)\n  let doubled = await scale.double(adjusted)\n  let bounded = await clamp.limit(doubled)\n  let result = await inspect.describe(bounded)\n  return result\n}`,
  },
  {
    id: "contract-error",
    name: "اكتشف تعارضًا",
    description: "مثال مقصود لفحص حدود الأنواع",
    input: { customer: "سارة", amount: 240 },
    source: `// خطأ مقصود: risk يستقبل Quote وليس Order\nuse python "risk" as risk\n\nflow invalid(order: Order) {\n  let result = await risk.assess(order)\n  return result\n}`,
  },
  {
    id: "pipeline",
    name: "مسار مختصر",
    description: "صياغة |> تربط اللغات الخمس دون متغير لكل خطوة",
    input: { customer: "عمر", amount: 120 },
    source: `// مرر نتيجة كل خطوة إلى التالية مع فحص العقود
use typescript "numbers@1.0.0" as numbers
use javascript "adjust@1.0.0" as adjust
use c "scale@1.0.0" as scale
use cpp "clamp@1.0.0" as clamp
use python "inspect@1.0.0" as inspect

flow simple(order: Order) {
  return order
    |> numbers.prepare
    |> adjust.apply
    |> scale.double
    |> clamp.limit
    |> inspect.describe
}`,
  },
  {
    id: "six-languages",
    name: "جسر اللغات الست",
    description: "TypeScript → JavaScript → C → C++ → C# → Python",
    input: { customer: "سارة", amount: 120 },
    source: `use typescript "numbers@1.0.0" as numbers
use javascript "adjust@1.0.0" as adjust
use c "scale@1.0.0" as scale
use cpp "clamp@1.0.0" as clamp
use csharp "offset@1.0.0" as offset
use python "inspect@1.0.0" as inspect

flow six(order: Order) {
  return order
    |> numbers.prepare
    |> adjust.apply
    |> scale.double
    |> clamp.limit
    |> offset.add
    |> inspect.describe
}`,
  },
  {
    id: "python-form",
    name: "صياغة بسيطة مثل بايثون",
    description: "def ومسافات واضحة، دون أقواس جسم أو let",
    input: { value: 120 },
    source: `# وحدة C معزولة عبر WASM، وليست تنفيذ Python
use wasm "wasmdouble@1.0.0" as safe

def double(input: NumberValue):
    return input |> safe.double_value`,
  },
  {
    id: "task-batch",
    name: "قائمة مهام متداخلة",
    description: "قوائم وكائنات متداخلة تعبر إلى Python",
    input: {
      owner: "سارة",
      tasks: [
        { title: "بناء", done: true },
        { title: "اختبار", done: false },
      ],
    },
    source: `use python "batchstats@1.0.0" as stats

def summarize(input: TaskBatch):
    return input |> stats.summarize`,
  },
];
