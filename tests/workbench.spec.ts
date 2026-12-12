import { test, expect } from "@playwright/test";

test("five-language flow runs and evidence becomes stale after input edits", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "تشغيل المسار", exact: true }).click();
  await expect(page.locator(".output-summary")).toContainText("اكتمل التشغيل");
  await expect(page.locator(".json-result")).toContainText("67600");
  await page.getByRole("tab", { name: "input.json" }).click();
  await page
    .getByRole("textbox", { name: "بيانات الإدخال JSON" })
    .fill('{"customer":"سارة","amount":200}');
  await expect(page.locator(".stale-banner")).toBeVisible();
  await page.getByRole("button", { name: "فريق العمل" }).click();
  await expect(
    page.getByText("وضع الفحوص المحلية", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".role-row")).toHaveCount(8);
  await expect(page.locator(".role-row").first()).toContainText("لم يُفحص");
});

test("known contract error blocks running and exposes the diagnostic", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "اكتشف تعارضًا" }).click();
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: /التشخيصات/ }).click();
  await expect(page.locator(".diagnostics")).toContainText("TYPE_MISMATCH");
});

test("local template planning requires review and unsupported prompts report limitations", async ({
  page,
}) => {
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  const before = await editor.inputValue();
  await page
    .getByRole("textbox", { name: "وصف الربط المطلوب" })
    .fill("تجهيز طلب");
  await page.getByRole("button", { name: "اقتراح المسار" }).click();
  await expect(page.locator(".proposal")).toBeVisible();
  await expect(editor).toHaveValue(before);
  await page.getByRole("button", { name: "تحميل للمراجعة" }).click();
  await expect(editor).toContainText("flow checkout");
  await page
    .getByRole("textbox", { name: "وصف الربط المطلوب" })
    .fill("اصنع لعبة فضائية");
  await page.getByRole("button", { name: "اقتراح المسار" }).click();
  await expect(page.locator(".toast[role=status]")).toContainText(
    "الطلبات الحرة تحتاج مزود",
  );
});

test("draft persists, mobile nav works and document has no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const editor = page.getByRole("textbox", { name: "مصدر لغة نسق" });
  await editor.fill("// مسودة محفوظة\n" + (await editor.inputValue()));
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("nasaq:draft:v1")))
    .toContain("مسودة محفوظة");
  await page.reload();
  await expect(editor).toContainText("مسودة محفوظة");
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBeTruthy();
  await page.getByRole("button", { name: "فتح القائمة" }).click();
  await expect(page.getByRole("button", { name: "إغلاق القائمة", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "إغلاق القائمة", exact: true }).click();
  await page.getByRole("button", { name: /الأمن والصلاحيات/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "الأمن والصلاحيات",
  );
  await expect(
    page.getByText("هذا الإصدار يشغّل مكونات محلية موثوقة فقط.", {
      exact: false,
    }),
  ).toBeVisible();
});

test("API rejects cross-origin requests, missing client header, malformed and oversized requests", async ({
  request,
}) => {
  const wrongOrigin = await request.post("/api/run", {
    headers: { Origin: "https://attacker.example", "X-Nasaq-Client": "local" },
    data: { source: "", input: {} },
  });
  expect(wrongOrigin.status()).toBe(403);
  const missingHeader = await request.post("/api/run", {
    data: { source: "", input: {} },
  });
  expect(missingHeader.status()).toBe(403);
  const malformed = await request.post("/api/run", {
    headers: { "X-Nasaq-Client": "local", "Content-Type": "application/json" },
    data: "{bad",
  });
  expect(malformed.status()).toBe(400);
  const oversized = await request.post("/api/analyze", {
    headers: { "X-Nasaq-Client": "local" },
    data: { source: "x".repeat(70000), input: {} },
  });
  expect(oversized.status()).toBe(413);
});

test("closed mobile navigation is inert and open drawer traps and restores focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const sidebar = page.locator("#main-navigation");
  await expect(sidebar).toHaveAttribute("inert", "");
  const menu = page.getByRole("button", { name: "فتح القائمة" });
  await menu.focus();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "تصدير", exact: true }),
  ).toBeFocused();
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("button", { name: "إغلاق القائمة", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "دليل البداية" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
  await expect(sidebar).toHaveAttribute("inert", "");
});

test("runtime refresh failure marks cached metadata offline and disables execution", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: /المكونات والعقود/ }).click();
  await page.route("**/api/meta", (route) => route.abort("connectionrefused"));
  await page.getByRole("button", { name: "تحديث الحالات" }).click();
  await expect(page.locator(".app-footer")).toContainText(
    "الخادم المحلي غير متصل",
  );
  await page.getByRole("button", { name: "افتح مساحة الربط" }).click();
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeDisabled();
  await page.unroute("**/api/meta");
  await page.getByRole("button", { name: "إعادة الاتصال" }).click();
  await expect(
    page.getByRole("button", { name: "تشغيل المسار", exact: true }),
  ).toBeEnabled();
});
