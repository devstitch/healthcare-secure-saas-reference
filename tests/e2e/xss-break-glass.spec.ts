import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { createDraftCaseViaApi } from "./helpers/cases";
import { SEED_USERS } from "./helpers/seed-users";

/**
 * Real API: a fresh case (so the one-grant-per-case rule never collides with another run),
 * a real break-glass grant whose reason carries an XSS payload.
 */
test("H14-T4 Playwright stored XSS: break-glass reason renders as text; no dialog fires (AC-18)", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  let dialogFired = false;
  page.on("dialog", async (dialog) => {
    dialogFired = true;
    await dialog.dismiss();
  });

  await loginAs(page, SEED_USERS.customerA);
  const caseId = await createDraftCaseViaApi(page, `H14-T4 XSS ${Date.now()}`);
  await logout(page);

  await loginAs(page, SEED_USERS.adminX);
  await page.goto(`/admin/cases/${caseId}`);
  await expect(page.getByTestId("admin-case-detail")).toBeVisible();
  await page.getByTestId("open-break-glass").click();

  const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>';
  await page.getByTestId("break-glass-reason").fill(`${xss} emergency review needed now`);
  await page.getByTestId("break-glass-submit").click();

  const bannerReason = page.getByTestId("break-glass-banner-reason");
  await expect(bannerReason).toBeVisible({ timeout: 10_000 });
  await expect(bannerReason).toContainText("<script>");
  // Must be text, not executed markup
  expect(await bannerReason.locator("script").count()).toBe(0);
  expect(await bannerReason.locator("img").count()).toBe(0);
  expect(dialogFired).toBe(false);

  await context.close();
});
