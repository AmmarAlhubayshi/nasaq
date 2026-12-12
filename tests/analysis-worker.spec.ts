import { test, expect } from "@playwright/test";
test("measure input-to-diagnostic latency on small and large bounded source", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "التشخيصات" }).click();
  const editor = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  const panel = page.getByRole("tabpanel", { name: "التشخيصات" });
  const samples = [];
  for (const size of [512, 8192, 28000]) {
    const times = [];
    for (let i = 0; i < 6; i++) {
      const code = i % 2 ? "RETURN_TYPE_MISMATCH" : "UNKNOWN_TYPE";
      const base = `use typescript "numbers" as n\nflow x(v: Order) -> ${i % 2 ? "Receipt" : "Unknown"} { return v |> n.prepare }\n#`;
      const start = await page.evaluate(() => performance.now());
      await editor.fill(base + "x".repeat(size - base.length));
      await expect(panel).toContainText(code);
      times.push(await page.evaluate(() => performance.now()) - start);
    }
    times.sort((a, b) => a - b);
    samples.push({ sourceChars: size, samples: times.length, p50Ms: times[3], maxMs: times[5] });
  }
  await testInfo.attach("analysis-latency", { body: JSON.stringify({ scope: "Playwright-driven fill through visible diagnostic; includes automation and rendering overhead; no before-UI baseline", samples }), contentType: "application/json" });
});
test("real worker handles rapid source changes and input-only edits without source reanalysis", async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    (window as unknown as { sourceRequests: number }).sourceRequests = 0;
    window.Worker = class extends Original {
      postMessage(message: unknown, options?: Transferable[] | StructuredSerializeOptions) {
        (window as unknown as { sourceRequests: number }).sourceRequests++;
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
    };
  });
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  const source = 'use typescript "numbers" as n\nflow x(v: Order) -> NumberValue { return v |> n.prepare }';
  for (let i = 0; i < 10; i++) await editor.fill(source.replace("NumberValue", i % 2 ? "Receipt" : "Unknown"));
  await editor.fill(source);
  const run = page.getByRole("button", { name: "تشغيل المسار", exact: true });
  await expect(run).toBeEnabled();
  const requests = await page.evaluate(() => (window as unknown as { sourceRequests: number }).sourceRequests);
  await page.getByRole("tab", { name: "input.json" }).click();
  const input = page.getByRole("textbox", { name: "بيانات الإدخال JSON" });
  await input.fill('{"customer":"اختبار","amount":"غير صالح"}');
  await expect(run).toBeDisabled();
  await input.fill('{"customer":"اختبار","amount":42}');
  await expect(run).toBeEnabled();
  expect(await page.evaluate(() => (window as unknown as { sourceRequests: number }).sourceRequests)).toBe(requests);
  await page.getByRole("tab", { name: "التشخيصات" }).click();
  await expect(page.getByRole("tabpanel", { name: "التشخيصات" })).not.toContainText("RETURN_TYPE_MISMATCH");
});
test("worker creation failure blocks running and explicit retry recovers", async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    let fail = true;
    window.Worker = class extends Original {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (fail) { fail = false; throw new Error("worker unavailable"); }
        super(url, options);
      }
    };
  });
  await page.goto("/");
  const run = page.getByRole("button", { name: "تشغيل المسار", exact: true });
  await expect(run).toBeDisabled();
  await page.getByRole("button", { name: "إعادة التحليل", exact: true }).click();
  await expect(run).toBeEnabled();
});
test("unresponsive worker times out, terminates and recovers on retry", async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    let drop = true;
    window.Worker = class extends Original {
      postMessage(message: unknown, options?: Transferable[] | StructuredSerializeOptions) {
        if (drop) { drop = false; return; }
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
    };
  });
  await page.goto("/");
  const run = page.getByRole("button", { name: "تشغيل المسار", exact: true });
  await expect(run).toBeDisabled();
  await page.getByRole("button", { name: "إعادة التحليل", exact: true }).waitFor({ state: "visible", timeout: 8000 });
  await expect(run).toBeDisabled();
  await page.getByRole("button", { name: "إعادة التحليل", exact: true }).click();
  await expect(run).toBeEnabled();
});
