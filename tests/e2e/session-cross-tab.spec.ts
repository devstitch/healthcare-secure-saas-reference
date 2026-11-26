import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

/** Real session (pages read on the server since F-02, so /api/me cannot be mocked). */
test("H5-T6 logout in tab A triggers logout in tab B (Playwright two pages)", async ({ browser }) => {
  const context = await browser.newContext();
  const pageA = await context.newPage();
  await loginAs(pageA, SEED_USERS.customerA);
  const pageB = await context.newPage();

  await pageA.goto("/cases");
  await pageB.goto("/cases");

  await expect(pageA.getByRole("heading", { name: "My cases" })).toBeVisible({ timeout: 15_000 });
  await expect(pageB.getByRole("heading", { name: "My cases" })).toBeVisible({ timeout: 15_000 });

  await pageA.getByRole("button", { name: "Account menu" }).click();
  await pageA.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(pageA).toHaveURL(/\/login(?:\?|$)/);
  await expect(pageB).toHaveURL(/\/login(?:\?|$)/, { timeout: 15_000 });

  await context.close();
});
