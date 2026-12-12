import { test, expect } from "@playwright/test";
test("editor reports two syntax positions and refuses execution until source is repaired", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "مصدر لغة نسق" }).fill('use typescript "numbers" as n;\nflow x(v: Order) {\nlet first = n.prepare(;\nlet second n.prepare(v);\nreturn first;\n}');
  await expect(page.getByRole("button", {name: "تشغيل المسار", exact: true})).toBeDisabled();
  await page.getByRole("tab", {name: /التشخيصات/}).click();
  await expect(page.locator("body")).toContainText("متوقع اسم لاتيني");
  await expect(page.locator("body")).toContainText("متوقع «=»");
});
