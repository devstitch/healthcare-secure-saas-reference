import { expect, test } from "@playwright/test";

test("H5-T6 logout in tab A triggers logout in tab B (Playwright two pages)", async ({
  browser,
}) => {
  const context = await browser.newContext();

  await context.route("**/api/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "u1",
        email: "customer.a@example.test",
        role: "CUSTOMER",
      }),
    });
  });
  await context.route("**/api/auth/logout", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });
  // Avoid real-API 401 on listCases → unauthenticated handler → cross-tab logout race.
  await context.route("**/api/cases**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], page: 1, size: 20, total: 0 }),
    });
  });

  const pageA = await context.newPage();
  const pageB = await context.newPage();

  await pageA.goto("/cases");
  await pageB.goto("/cases");

  await expect(pageA.getByRole("heading", { name: "My cases" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(pageB.getByRole("heading", { name: "My cases" })).toBeVisible({
    timeout: 15_000,
  });

  await pageA.getByRole("button", { name: "Sign out" }).click();

  await expect(pageA).toHaveURL(/\/login$/);
  await expect(pageB).toHaveURL(/\/login$/);

  await context.close();
});
