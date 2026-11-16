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
  await expect(page.getByRole("heading", { name: "SecureFlow" })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});
