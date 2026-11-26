import { expect, test } from "@playwright/test";

test("H1-T4 Playwright smoke: home page loads with no console errors", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    consoleErrors.push(err.message);
  });

  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  // Hero brand is the only h1; other headings also contain "SecureFlow" (F-05).
  await expect(page.locator("#home-brand")).toBeVisible();
  expect(consoleErrors).toEqual([]);
});
