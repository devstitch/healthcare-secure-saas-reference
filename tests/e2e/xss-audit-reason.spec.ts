import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/**
 * AC-18 / FH-21: stored XSS in a healthcare free-text reason must render as text.
 * Uses emergency-access reason (Week 1 break-glass retired) → admin audit panel.
 */
test("FH-21 Playwright stored XSS: emergency reason renders as text on audit (AC-18)", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  let dialogFired = false;
  page.on("dialog", async (dialog) => {
    dialogFired = true;
    await dialog.dismiss();
  });

  const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>';
  const reason = `${xss} emergency review needed for coverage gap`;

  // cl-2 is not on PT-A's care team (seed) → can open emergency access for MRN-TEST-000001.
  await loginAs(page, SEED_USERS.cl2);
  const grant = await page.request.post("/api/emergency-access", {
    data: { mrn: "MRN-TEST-000001", reason },
    headers: { Origin: APP_ORIGIN },
  });
  expect(grant.status(), await grant.text()).toBe(201);
  await logout(page);

  await loginAs(page, SEED_USERS.ad1);
  await page.goto("/admin/audit");
  await expect(page.getByTestId("admin-audit-panel")).toBeVisible({ timeout: 15_000 });

  // Filter to emergency starts so the XSS row is on the first page.
  await page.getByTestId("filter-action").selectOption("EMERGENCY_ACCESS_STARTED");
  await page.getByTestId("apply-filters").click();

  const reasonCell = page.getByTestId("audit-reason").filter({ hasText: "<script>" }).first();
  await expect(reasonCell).toBeVisible({ timeout: 15_000 });
  expect(await reasonCell.locator("script").count()).toBe(0);
  expect(await reasonCell.locator("img").count()).toBe(0);
  expect(dialogFired).toBe(false);

  await context.close();
});
