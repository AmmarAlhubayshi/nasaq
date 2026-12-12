import { test, expect } from "@playwright/test";
test("Python-inspired syntax runs the isolated numeric module in the workbench", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "صياغة بسيطة مثل بايثون", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "مصدر لغة نسق" }),
  ).toContainText("def double");
  const run = page.getByRole("button", { name: "تشغيل المسار", exact: true });
  await expect(run).toBeEnabled();
  await run.click();
  await expect(page.locator(".output-summary")).toContainText("اكتمل التشغيل");
  await expect(page.locator(".json-result")).toContainText("240");
});
