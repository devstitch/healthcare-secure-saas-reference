import { expect, test } from "@playwright/test";
import { SEED_PASSWORD, SEED_USERS } from "./helpers/seed-users";

const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/**
 * FH-17 / H17-T1 (HC-10): workforce without MFA is routed to /mfa (or /mfa/setup) from staff routes.
 */
test("H17-T1 (HC-10) workforce without MFA is routed to /mfa from every staff route", async ({
  page,
}) => {
  const res = await page.request.post("/api/auth/login", {
    data: { email: SEED_USERS.cl1, password: SEED_PASSWORD },
    headers: { Origin: APP_ORIGIN },
  });
  expect(res.ok()).toBe(true);

  for (const path of ["/care", "/desk", "/admin", "/privacy"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/mfa(?:\/setup)?(?:\/|$)/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", {
        name: /multi-factor|confirm it’s you|set up multi-factor/i,
      }),
    ).toBeVisible();
  }
});
