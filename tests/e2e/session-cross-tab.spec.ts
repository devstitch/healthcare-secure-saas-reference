import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

/** Real session (pages read on the server since F-02, so /api/me cannot be mocked). */
test("H5-T6 logout in tab A triggers logout in tab B (Playwright two pages)", async ({ browser }) => {
  const context = await browser.newContext();
  const pageA = await context.newPage();
  // pt-a has a linked patient record; the Week 1 customer.a account has none, so /portal is 404 for it.
  await loginAs(pageA, SEED_USERS.ptA);
  const pageB = await context.newPage();

  await pageA.goto("/portal");
  await pageB.goto("/portal");

  await expect(pageA.getByTestId("patient-portal")).toBeVisible({ timeout: 15_000 });
  await expect(pageB.getByTestId("patient-portal")).toBeVisible({ timeout: 15_000 });

  await pageA.getByRole("button", { name: "Account menu" }).click();
  await pageA.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(pageA).toHaveURL(/\/login(?:\?|$)/);
  await expect(pageB).toHaveURL(/\/login(?:\?|$)/, { timeout: 15_000 });

  await context.close();
});
