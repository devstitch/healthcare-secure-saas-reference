import { expect, test } from "@playwright/test";

test("H4-T6 Playwright: login sets no localStorage/sessionStorage entries", async ({ page }) => {
  // Exercise the login UI against whatever backend/mock is available; assert storage stays empty.
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email", { exact: true }).fill("customer.a@example.test");
  // exact: true — avoid matching the "Show password" toggle aria-label
  await page.getByLabel("Password", { exact: true }).fill("Seed-nWJB993RBH1Y!");
  await page.getByRole("button", { name: "Sign in" }).click();

  // Whether login succeeds or shows an error, auth must not write browser storage.
  await page.waitForTimeout(500);
  const local = await page.evaluate(() => Object.keys(localStorage));
  const session = await page.evaluate(() => Object.keys(sessionStorage));
  expect(local).toEqual([]);
  expect(session).toEqual([]);
});
