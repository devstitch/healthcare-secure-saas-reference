import { expect, test } from "@playwright/test";
import { SEED_PASSWORD, SEED_USERS } from "./helpers/seed-users";

const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/**
 * FH-17 / H17-T1 (HC-10): workforce without MFA is routed to /mfa from staff routes.
 */
test("FH-17 workforce login lands on /mfa until challenge completes (HC-10)", async ({ page }) => {
  const res = await page.request.post("/api/auth/login", {
    data: { email: SEED_USERS.cl1, password: SEED_PASSWORD },
    headers: { Origin: APP_ORIGIN },
  });
  expect(res.ok()).toBe(true);

  await page.goto("/care");
  await expect(page).toHaveURL(/\/mfa(?:\/|$)/, { timeout: 15_000 });
  await expect(
    page.getByRole("heading", {
      name: /multi-factor|confirm it’s you|set up multi-factor/i,
    }),
  ).toBeVisible();
});
