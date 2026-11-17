import { expect, test } from "@playwright/test";

test("H14-T5 Playwright: after a full journey, localStorage and sessionStorage are empty", async ({
  browser,
}) => {
  const context = await browser.newContext();

  await context.route("**/api/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "11111111-1111-4111-8111-111111111111",
        email: "customer.a@example.test",
        role: "CUSTOMER",
      }),
    });
  });

  await context.route("**/api/cases**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], page: 1, size: 10, total: 0 }),
    });
  });

  await context.route("**/api/auth/logout", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });

  const page = await context.newPage();
  await page.goto("/cases");
  await expect(page.getByRole("heading", { name: "My cases" })).toBeVisible();
  await page.goto("/cases/new");
  await page.goto("/cases");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);

  const local = await page.evaluate(() => Object.keys(localStorage));
  const session = await page.evaluate(() => Object.keys(sessionStorage));
  expect(local).toEqual([]);
  expect(session).toEqual([]);

  await context.close();
});
