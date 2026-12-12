import { test, expect } from "@playwright/test";
test("declared output mismatch blocks execution and diagnoses the declared type", async ({ page }) => {
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  const source = 'use typescript "numbers" as n\nflow prepare(order: Order) -> Receipt {\n let r = n.prepare(order)\n return r\n}';
  await editor.fill(source);
  await page.getByRole("tab", { name: "التشخيصات" }).click();
  await expect(page.getByRole("tabpanel", { name: "التشخيصات" })).toContainText("RETURN_TYPE_MISMATCH");
  await expect(page.getByRole("button", { name: "تشغيل المسار", exact: true })).toBeDisabled();
  await editor.fill(source.replace("-> Receipt", "-> NumberValue"));
  await expect(page.getByRole("tabpanel", { name: "التشخيصات" })).not.toContainText("RETURN_TYPE_MISMATCH");
});
