import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

async function assertAxeClean(page: import("@playwright/test").Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(serious, `${name}: ${serious.map((v) => v.id).join(", ")}`).toEqual([]);
}

const DESKTOP_SCREENS: Array<{ email: string; route: string; name: string }> = [
  { email: SEED_USERS.fd1, route: "/desk/patients", name: "desk-patients" },
  { email: SEED_USERS.fd1, route: "/desk/schedule", name: "desk-schedule" },
  { email: SEED_USERS.cl1, route: "/care/patients", name: "care-patients" },
  { email: SEED_USERS.cl1, route: "/care/emergency-access", name: "emergency" },
  { email: SEED_USERS.ad1, route: "/admin/users", name: "admin-users" },
  { email: SEED_USERS.ad1, route: "/admin/care-team", name: "admin-care-team" },
  { email: SEED_USERS.po1, route: "/privacy", name: "privacy" },
  { email: SEED_USERS.po1, route: "/privacy/audit", name: "privacy-audit" },
  { email: SEED_USERS.po1, route: "/privacy/emergency-access", name: "privacy-emergency" },
];

test.describe("H30 axe healthcare screens", () => {
  test("H30-T4 axe zero serious/critical on workforce screens", async ({ page }) => {
    for (const screen of DESKTOP_SCREENS) {
      await loginAs(page, screen.email);
      await page.goto(screen.route);
      await page.waitForLoadState("domcontentloaded");
      await assertAxeClean(page, screen.name);
      await logout(page);
    }
  });

  test("H30-T4 axe + keyboard on patient portal (mobile viewport)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, SEED_USERS.ptA);

    for (const route of ["/portal", "/portal/profile", "/portal/documents", "/portal/access-report"]) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      await assertAxeClean(page, `portal-${route}`);
    }

    // Keyboard-only: tab to Documents nav and activate.
    await page.goto("/portal");
    await page.keyboard.press("Tab");
    let reached = false;
    for (let i = 0; i < 40; i += 1) {
      const handle = await page.evaluateHandle(() => document.activeElement);
      const text = await handle.evaluate((el) => (el?.textContent ?? "").trim());
      const href = await handle.evaluate((el) => (el as HTMLAnchorElement | null)?.href ?? "");
      if (/documents/i.test(text) || /\/portal\/documents/.test(href)) {
        await page.keyboard.press("Enter");
        reached = true;
        break;
      }
      await page.keyboard.press("Tab");
    }
    expect(reached).toBe(true);
    await expect(page).toHaveURL(/\/portal\/documents/, { timeout: 10_000 });
    await logout(page);
  });
});
