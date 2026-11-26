import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

test("H14-T5 Playwright: after a full journey, localStorage and sessionStorage are empty", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await loginAs(page, SEED_USERS.customerA);

  await page.goto("/cases");
  await expect(page.getByRole("heading", { name: "My cases" })).toBeVisible();
  await page.goto("/cases/new");
  await page.goto("/cases");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);

  const local = await page.evaluate(() => Object.keys(localStorage));
  const session = await page.evaluate(() => Object.keys(sessionStorage));
  expect(local).toEqual([]);
  expect(session).toEqual([]);

  await context.close();
});
