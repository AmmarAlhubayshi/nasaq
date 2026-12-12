import { test, expect } from "@playwright/test";

test("compact five-language pipeline executes through the ordinary editor and evidence", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "مسار مختصر", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "مصدر لغة نسق" }),
  ).toContainText("|> inspect.describe");
  const run = page.getByRole("button", { name: "تشغيل المسار", exact: true });
  await expect(run).toBeEnabled();
  await run.click();
  await expect(page.locator(".output-summary")).toContainText("اكتمل التشغيل");
  await expect(page.locator(".json-result")).toContainText("67600");
});
