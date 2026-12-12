import { test, expect } from "@playwright/test";

test("repository search finds real examples and only applies a selected result", async ({
  page,
}) => {
  await page.goto("/");
  const source = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  const original = await source.inputValue();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", {
    name: "البحث في أمثلة المشروع",
  });
  await expect(search).toBeFocused();
  await search.fill("تجهيز طلب");
  await expect(
    page.getByRole("button", { name: "افتح نتيجة تجهيز طلب", exact: true }),
  ).toBeVisible();
  await expect(source).toHaveValue(original);
  await page
    .getByRole("button", { name: "افتح نتيجة تجهيز طلب", exact: true })
    .click();
  await expect(source).toContainText("flow checkout");
  await expect(search).toHaveValue("");
  await search.fill("no-such-example");
  await expect(page.locator(".search-results")).toContainText(
    "لا يوجد مثال مطابق",
  );
  await search.press("Escape");
  await expect(page.locator(".search-results")).toHaveCount(0);
});

test("repository sections and file explorer remain usable without document overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "أقسام المشروع" })
    .getByRole("button", { name: /فريق العمل/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "فريق العمل",
  );
  await page
    .getByRole("navigation", { name: "أقسام المشروع" })
    .getByRole("button", { name: "مساحة الربط", exact: true })
    .click();
  await page.getByRole("button", { name: "input.json", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "بيانات الإدخال JSON" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("navigation", { name: "أقسام المشروع" })
    .getByRole("button", { name: "التوثيق", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "دليل البداية",
  );
});
