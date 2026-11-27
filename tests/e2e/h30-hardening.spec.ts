import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

/** Seeded canaries that must never appear outside intentional PHI views for the right role. */
const CANARIES = [
  "PHI-CANARY-NAME",
  "PHI-CANARY-MED-7731",
  "MRN-CANARY-000001",
  "+15555550196",
];

const PHI_ROUTES_BY_ROLE: Array<{
  email: string;
  routes: string[];
}> = [
  {
    email: SEED_USERS.ptA,
    routes: ["/portal", "/portal/profile", "/portal/appointments", "/portal/documents", "/portal/access-report"],
  },
  {
    email: SEED_USERS.fd1,
    routes: ["/desk", "/desk/patients", "/desk/schedule"],
  },
  {
    email: SEED_USERS.cl1,
    routes: ["/care/patients", "/care/emergency-access"],
  },
  {
    email: SEED_USERS.ad1,
    routes: ["/admin/users", "/admin/care-team", "/admin/audit"],
  },
  {
    email: SEED_USERS.po1,
    routes: ["/privacy", "/privacy/audit", "/privacy/emergency-access"],
  },
];

test.describe("H30 hardening", () => {
  test("H30-T2 (HC-23) PHI pages return no-store; back after logout shows nothing", async ({
    page,
  }) => {
    await loginAs(page, SEED_USERS.ptA);
    const res = await page.goto("/portal");
    expect(res?.ok()).toBeTruthy();
    const cache = (res?.headers()["cache-control"] ?? "").toLowerCase();
    expect(cache).toMatch(/no-store/);

    await expect(page.getByTestId("patient-portal")).toBeVisible();
    await logout(page);
    await expect(page).toHaveURL(/\/login/);

    // Browser back must not resurrect authenticated PHI markup.
    await page.goBack();
    await page.waitForTimeout(500);
    const url = page.url();
    expect(url).toMatch(/\/login|\/$/);
    const html = await page.content();
    for (const c of CANARIES) {
      expect(html).not.toContain(c);
    }
    await expect(page.getByTestId("patient-chart")).toHaveCount(0);
  });

  test("H30-T3 (HC-25) crawl role routes: no PHI in URLs or titles", async ({ page }) => {
    for (const entry of PHI_ROUTES_BY_ROLE) {
      await loginAs(page, entry.email);
      for (const route of entry.routes) {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");
        const url = page.url();
        expect(url, route).not.toMatch(/mrn=|dob=|name=|legalName=|dateOfBirth=/i);
        for (const c of ["PHI-CANARY-NAME", "MRN-TEST-000001", "1990-01-15"]) {
          expect(url, `${route} url`).not.toContain(c);
        }
        const title = await page.title();
        expect(title, route).not.toMatch(/PHI-CANARY|MRN-TEST-|1990-01-15/i);
        expect(title).toMatch(/SecureFlow/);
      }
      await logout(page);
    }
  });

  test("H30-T1 (HC-14) canary scan of HTML/storage/console on role home screens", async ({
    page,
  }) => {
    const consoleHits: string[] = [];
    page.on("console", (msg) => {
      const text = msg.text();
      for (const c of CANARIES) {
        if (text.includes(c)) consoleHits.push(`${c} in console: ${text}`);
      }
    });

    // Admin / privacy / front-desk homes must not paint clinical canaries.
    // Patient portal and clinician chart intentionally show own/team PHI — those are
    // covered by role DTOs; here we assert staff-admin surfaces stay clean.
    const cleanHomes: Array<{ email: string; route: string }> = [
      { email: SEED_USERS.ad1, route: "/admin/users" },
      { email: SEED_USERS.ad1, route: "/admin/care-team" },
      { email: SEED_USERS.ad1, route: "/admin/audit" },
      { email: SEED_USERS.po1, route: "/privacy" },
      { email: SEED_USERS.fd1, route: "/desk" },
      { email: SEED_USERS.cl1, route: "/care/patients" },
    ];

    for (const home of cleanHomes) {
      await loginAs(page, home.email);
      await page.goto(home.route);
      await page.waitForLoadState("networkidle");
      const html = await page.content();
      // Clinical medication canary must never appear outside intake/chart clinical panels.
      expect(html, home.route).not.toContain("PHI-CANARY-MED-7731");
      const storage = await page.evaluate(() => {
        const out: string[] = [];
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (k) out.push(`${k}=${localStorage.getItem(k)}`);
        }
        for (let i = 0; i < sessionStorage.length; i += 1) {
          const k = sessionStorage.key(i);
          if (k) out.push(`${k}=${sessionStorage.getItem(k)}`);
        }
        return out.join("\n");
      });
      for (const c of CANARIES) {
        expect(storage, `${home.route} storage`).not.toContain(c);
      }
      await logout(page);
    }

    expect(consoleHits).toEqual([]);
  });
});
