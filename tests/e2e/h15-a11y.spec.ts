import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

async function expectNoSeriousOrCritical(page: import("@playwright/test").Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const bad = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(bad, `${label}: ${JSON.stringify(bad.map((v) => v.id))}`).toEqual([]);
}

test.describe("H15 accessibility (axe)", () => {
  test.describe.configure({ timeout: 120_000 });

  test("H15-T3 axe: zero serious/critical on login, cases, case detail, review, admin users, audit", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expectNoSeriousOrCritical(page, "login");

    await loginAs(page, SEED_USERS.customerA);
    await page.goto("/cases");
    await expect(page.getByRole("heading", { name: "My cases" })).toBeVisible({
      timeout: 20_000,
    });
    await expectNoSeriousOrCritical(page, "cases");

    const caseHref = await page
      .locator('a[href^="/cases/"]:not([href="/cases/new"])')
      .first()
      .getAttribute("href");
    expect(caseHref).toBeTruthy();
    await page.goto(caseHref!);
    await expect(page.getByRole("heading", { name: /Case/i })).toBeVisible({
      timeout: 20_000,
    });
    await expectNoSeriousOrCritical(page, "case detail");
    await logout(page);

    await loginAs(page, SEED_USERS.teamT1);
    await page.goto("/review");
    await expect(page.getByRole("heading", { name: "Assigned cases" })).toBeVisible({
      timeout: 20_000,
    });
    await expectNoSeriousOrCritical(page, "review");
    await logout(page);

    await loginAs(page, SEED_USERS.adminX);
    await page.goto("/admin/users");
    await expect(page.getByTestId("admin-users-panel")).toBeVisible({ timeout: 20_000 });
    await expectNoSeriousOrCritical(page, "admin users");

    await page.goto("/admin/audit");
    await expect(page.getByTestId("admin-audit-panel")).toBeVisible({ timeout: 20_000 });
    await expectNoSeriousOrCritical(page, "audit");

    await context.close();
  });
});
