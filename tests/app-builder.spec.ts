import { test, expect } from "@playwright/test";

test("app factory previews actual files, invalidates edits and rejects unsupported specifications", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "مصنع التطبيقات", exact: true })
    .click();
  await page.getByRole("button", { name: "معاينة خطة التطبيق" }).click();
  const plan = page.getByRole("region", { name: "خطة التطبيق" });
  await expect(plan).toContainText("24 ملفًا");
  await expect(plan).toContainText("public/client.js");
  await expect(plan).toContainText("لم تُشغّل اختبارات التطبيق");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "تنزيل المواصفة المعتمدة" }).click();
  expect((await downloadEvent).suggestedFilename()).toBe("app-spec.json");
  const source = page.getByRole("textbox", { name: "مواصفة التطبيق" });
  await page.getByText("المواصفة المتقدمة — اختياري", { exact: true }).click();
  await source.fill('{"blueprint":"arbitrary"}');
  await expect(plan).toHaveCount(0);
  await page.getByRole("button", { name: "معاينة خطة التطبيق" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const response = await request.post("/api/apps/preview", {
    data: { source: "{}", format: "json" },
  });
  expect(response.status()).toBe(403);
  const bounded = await request.post("/api/apps/preview", {
    headers: { "X-Nasaq-Client": "local" },
    data: { source: "{}", format: "json", out: "generated/test" },
  });
  expect(bounded.status()).toBe(400);
});

test("editing during a preview request discards its stale response", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "مصنع التطبيقات", exact: true })
    .click();
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let entered!: () => void;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  await page.route("**/api/apps/preview", async (route) => {
    const response = await route.fetch();
    entered();
    await held;
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "معاينة خطة التطبيق" }).click();
  await started;
  await page.getByText("المواصفة المتقدمة — اختياري", { exact: true }).click();
  await page.getByRole("textbox", { name: "مواصفة التطبيق" }).fill("{}");
  release();
  await expect(
    page.getByRole("button", { name: "معاينة خطة التطبيق" }),
  ).toBeEnabled();
  await expect(page.getByRole("region", { name: "خطة التطبيق" })).toHaveCount(
    0,
  );
});
