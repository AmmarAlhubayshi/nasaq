import { test, expect } from "@playwright/test";

test("registry exposes exact versions and unsupported pins block execution", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "المكونات والعقود" }).click();
  await expect(
    page.getByText("scale@1.0.0 · double()", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "افتح مساحة الربط" }).click();
  await page.getByRole("button", { name: "مسار مختصر", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  await editor.fill(
    (await editor.inputValue()).replace("scale@1.0.0", "scale@2.0.0"),
  );
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "التشخيصات" }).click();
  await expect(
    page.getByRole("tabpanel", { name: "التشخيصات" }).getByText(/scale@2.0.0 أو إصداره خارج السجل الموثوق/),
  ).toBeVisible();
});
