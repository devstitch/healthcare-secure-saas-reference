import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/**
 * AC-18 / FH-21: stored XSS in a healthcare free-text reason must render as text.
 * Uses emergency-access reason (Week 1 break-glass retired) → privacy officer review queue.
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

  // cl-2 is not on PT-B's care team (seed) → can open emergency access for MRN-TEST-000002.
  // PT-B, not PT-A: the H30 journey opens CL-2's grant on PT-A, and only one active grant per
  // clinician + patient is allowed (FH-18), so sharing PT-A made this test order-dependent (409).
  await loginAs(page, SEED_USERS.cl2);
  const grant = await page.request.post("/api/emergency-access", {
    data: { mrn: "MRN-TEST-000002", reason },
    headers: { Origin: APP_ORIGIN },
  });
  expect(grant.status(), await grant.text()).toBe(201);
  await logout(page);

  // The free-text emergency reason is rendered on the privacy officer's review queue (the admin
  // audit page shows security events only and the PO explorer shows no reasons), so that is the
  // stored-XSS sink to prove (AC-18).
  await loginAs(page, SEED_USERS.po1);
  await page.goto("/privacy/emergency-access");
  await expect(page.getByTestId("privacy-emergency-queue")).toBeVisible({ timeout: 15_000 });

  const item = page.getByTestId("privacy-emergency-item").filter({ hasText: "<script>" }).first();
  await expect(item).toBeVisible({ timeout: 15_000 });
  expect(await item.locator("script").count()).toBe(0);
  expect(await item.locator("img").count()).toBe(0);
  expect(dialogFired).toBe(false);

  await context.close();
});
