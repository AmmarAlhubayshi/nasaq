import { test, expect } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
// @ts-expect-error First-party JavaScript template fixture has no TypeScript declaration.
import { createTaskApp } from "../templates/local-crud/app.mjs";

test("trusted template supports real Arabic CRUD, keyboard entry and restart persistence", async ({
  page,
}) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "nasaq-ui-template-"));
  let app = createTaskApp({
    database: path.join(directory, "tasks.sqlite"),
    title: "اختبار مهامي",
  });
  try {
    let base: string = await app.listen();
    await page.goto(base + "/tasks");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "اختبار مهامي",
    );
    const field = page.getByRole("textbox", { name: "مهمة جديدة" });
    await field.fill("إعداد مشروع نسق");
    await field.press("Enter");
    await expect(page.locator(".task-text")).toHaveText("إعداد مشروع نسق");
    await page
      .getByRole("button", { name: "تعديل: إعداد مشروع نسق", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "تعديل: إعداد مشروع نسق", exact: true })
      .fill("مهمة معدلة");
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    const completion = page.getByRole("checkbox", {
      name: "تغيير حالة: مهمة معدلة",
    });
    await completion.focus();
    await completion.press("Space");
    await expect(page.locator(".task-text.done")).toHaveText("مهمة معدلة");
    await expect(completion).toBeFocused();
    await page.goto("about:blank");
    await app.close();
    app = createTaskApp({
      database: path.join(directory, "tasks.sqlite"),
      title: "اختبار مهامي",
    });
    base = await app.listen();
    await page.goto(base + "/tasks");
    await expect(page.getByRole("checkbox")).toBeChecked();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "حذف: مهمة معدلة", exact: true })
      .click();
    await expect(page.locator("#empty")).toBeVisible();
    await field.fill("   ");
    await field.press("Enter");
    await expect(page.getByRole("alert")).toContainText("غير فارغ");
  } finally {
    await page.goto("about:blank");
    await app.close();
    await rm(directory, { recursive: true, force: true });
  }
});
