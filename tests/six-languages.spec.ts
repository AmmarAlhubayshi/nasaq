import { test, expect } from "@playwright/test";
test("six-language program includes the C# worker in real execution evidence", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "جسر اللغات الست", exact: true })
    .click();
  const run = page.getByRole("button", { name: "تشغيل المسار", exact: true });
  await expect(run).toBeEnabled();
  await run.click();
  await expect(page.locator(".output-summary")).toContainText("اكتمل التشغيل");
  await expect(page.locator(".json-result")).toContainText("69169");
});
