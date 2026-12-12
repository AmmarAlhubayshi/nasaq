import { test, expect } from "@playwright/test";
test("source diagnostics display the original column in the workbench", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "مصدر لغة نسق" })
    .fill('use ruby "missing" as r\nflow x(v: Order) { return v |> r.call }');
  await page.getByRole("tab", { name: "التشخيصات" }).click();
  await expect(page.locator(".diagnostics")).toContainText("السطر 1، العمود 5");
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeDisabled();
});
