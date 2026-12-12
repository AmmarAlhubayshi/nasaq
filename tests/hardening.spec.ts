import { test, expect } from "@playwright/test";
import { examples } from "../src/core/examples.ts";

test("API guards cover mixed-case route spellings accepted by Express", async ({
  request,
}) => {
  for (const endpoint of ["/API/run", "/Api/Analyze", "/aPi/plan"]) {
    const response = await request.post(endpoint, {
      data: endpoint.toLowerCase().endsWith("/plan")
        ? { intent: "تجهيز طلب" }
        : { source: examples[0].source, input: examples[0].input },
    });
    expect(response.status(), endpoint).toBe(403);
  }
  const crossOrigin = await request.post("/API/run", {
    headers: { Origin: "https://untrusted.example", "X-Nasaq-Client": "local" },
    data: { source: examples[0].source, input: examples[0].input },
  });
  expect(crossOrigin.status()).toBe(403);
});

test("editor tabs expose a controlled panel and support arrow and Home navigation", async ({
  page,
}) => {
  await page.goto("/");
  const source = page.getByRole("tab", { name: "polyglot.nasq" });
  const input = page.getByRole("tab", { name: "input.json" });
  await source.focus();
  await page.keyboard.press("ArrowRight");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-selected", "true");
  await expect(source).toHaveAttribute("tabindex", "-1");
  await expect(
    page.getByRole("tabpanel", { name: "input.json" }),
  ).toBeVisible();
  await page.keyboard.press("Home");
  await expect(source).toBeFocused();
  await expect(source).toHaveAttribute("aria-selected", "true");
});

test("result tabs support keyboard selection with RTL direction", async ({
  page,
}) => {
  await page.goto("/");
  const output = page.getByRole("tab", { name: "المخرجات", exact: true });
  const trace = page.getByRole("tab", { name: /سجل التنفيذ/ });
  await output.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(trace).toBeFocused();
  await expect(trace).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tabpanel", { name: /سجل التنفيذ/ }),
  ).toBeVisible();
});
