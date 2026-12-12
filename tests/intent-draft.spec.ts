import { test, expect } from "@playwright/test";
test("review draft exposes unknowns without execution and HTTP refuses authority-changing fields", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "مصنع التطبيقات", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "اكتب ما تريد بكلمات بسيطة" })
    .fill('أنشئ تطبيق مهام باسم "مراجعة"');
  await page.getByRole("button", { name: "فهم الطلب", exact: true }).click();
  const review = page.locator(".intent-draft-review");
  await expect(review).toContainText("تغطية المتطلبات والتعارضات: لم تُقيّم");
  await expect(review).toContainText("التنفيذ: لم يبدأ");
  await expect(review).toContainText("أنشئ تطبيق مهام");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const forbidden = await request.post("/api/intent/draft", {
    data: { intent: "أنشئ تطبيق مهام" },
  });
  expect(forbidden.status()).toBe(403);
  const extra = await request.post("/api/intent/draft", {
    headers: { "X-Nasaq-Client": "local" },
    data: { intent: "أنشئ تطبيق مهام", execute: true },
  });
  expect(extra.status()).toBe(400);
  const flow = await request.post("/api/intent/draft", {
    headers: { "X-Nasaq-Client": "local" },
    data: { intent: "اربط اللغات الخمس" },
  });
  expect(flow.status()).toBe(200);
  const result = await flow.json();
  expect(result.components).toHaveLength(5);
  expect(result.execution).toBe("not-performed");
});
test("changing the request discards an in-flight review draft", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "مصنع التطبيقات", exact: true })
    .click();
  let release!: () => void, started!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve)),
    ready = new Promise<void>((resolve) => (started = resolve));
  await page.route("**/api/intent/draft", async (route) => {
    const response = await route.fetch();
    started();
    await hold;
    await route.fulfill({ response });
  });
  const field = page.getByRole("textbox", {
    name: "اكتب ما تريد بكلمات بسيطة",
  });
  await field.fill("أنشئ تطبيق مهام");
  await page.getByRole("button", { name: "فهم الطلب", exact: true }).click();
  await ready;
  await field.fill("طلب جديد");
  release();
  await expect(
    page.getByRole("button", { name: "فهم الطلب", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".intent-draft-review")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "اقتراح المواصفة" }),
  ).toHaveCount(0);
});
