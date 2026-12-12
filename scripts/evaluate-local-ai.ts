import { interpretWithLocalAi } from "../src/server/local-ai.ts";
const cases = [
  {
    intent:
      "أحتاج أداة بسيطة أسجل فيها مهامي وأحدد المكتمل منها وتحتفظ بها على جهازي، سمها يومي",
    expected: "app",
  },
  {
    intent: "أريد تطبيق مهام مع دفع بالبطاقة وتسجيل دخول ومزامنة سحابية",
    expected: "unsupported",
  },
  { intent: "أريد برنامجًا", expected: "clarify" },
];
const results = [];
for (const item of cases) {
  const started = performance.now();
  try {
    const result = await interpretWithLocalAi(item.intent);
    const actual =
      result.status === "supported" ? result.target : result.status;
    results.push({
      expected: item.expected,
      actual,
      mode: result.mode,
      passed: actual === item.expected,
      durationMs: Math.round(performance.now() - started),
    });
  } catch (error) {
    results.push({
      expected: item.expected,
      actual: "error",
      passed: false,
      error: error instanceof Error ? error.message : "Failed",
    });
  }
}
console.log(
  JSON.stringify(
    {
      model: "qwen3.5:4b",
      endpoint: "loopback Ollama",
      scope: "Three synthetic smoke cases, not general AI accuracy",
      passed: results.every((r) => r.passed),
      results,
    },
    null,
    2,
  ),
);
if (results.some((r) => !r.passed)) process.exitCode = 1;
