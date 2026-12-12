import { test, expect } from "@playwright/test";

test("ordinary words propose a named task app, preserve review and reject unmet requirements", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "مصنع التطبيقات", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "مواصفة التطبيق" }),
  ).toBeHidden();
  const words = page.getByRole("textbox", {
    name: "اكتب ما تريد بكلمات بسيطة",
  });
  await words.fill('أنشئ تطبيق مهام باسم "مشروعي"');
  await page.getByRole("button", { name: "فهم الطلب", exact: true }).click();
  const candidate = page.getByRole("region", { name: "اقتراح المواصفة" });
  await expect(candidate).toContainText("مشروعي");
  // The proposal has not replaced the default specification.
  await page.getByRole("button", { name: "معاينة خطة التطبيق" }).click();
  await expect(
    page
      .getByRole("region", { name: "خطة التطبيق" })
      .getByRole("heading", { level: 2 }),
  ).toHaveText("مهامي");
  await page.getByRole("button", { name: "اعتماد المواصفة للمراجعة" }).click();
  await page.getByRole("button", { name: "معاينة خطة التطبيق" }).click();
  await expect(
    page
      .getByRole("region", { name: "خطة التطبيق" })
      .getByRole("heading", { level: 2 }),
  ).toHaveText("مشروعي");
  await words.fill("أنشئ تطبيق مهام مع تسجيل دخول");
  await expect(candidate).toHaveCount(0);
  await page.getByRole("button", { name: "فهم الطلب", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("غير مدعوم بالكامل");
  const refused = await request.post("/api/plan", {
    headers: { "X-Nasaq-Client": "local" },
    data: { intent: "لا تنشئ طلب" },
  });
  expect(refused.status()).toBe(422);
});
