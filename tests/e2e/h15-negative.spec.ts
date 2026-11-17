import { expect, test } from "@playwright/test";
import { NOT_FOUND_MESSAGE } from "@/components/errors/NotFoundView";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

/**
 * H15-T2 — negative access checks against the real API.
 * Uses seeded cases (customer B DRAFT, and T1-assigned cases from seed).
 */
test.describe("H15 negative E2E (real API)", () => {
  test.describe.configure({ timeout: 90_000 });

  test("H15-T2 each negative E2E passes", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Resolve customer B's case id via API after login (list).
    await loginAs(page, SEED_USERS.customerB);
    await page.goto("/cases");
    await expect(page.getByRole("heading", { name: "My cases" })).toBeVisible({
      timeout: 20_000,
    });
    const bCaseHref = await page
      .locator('a[href^="/cases/"]:not([href="/cases/new"])')
      .first()
      .getAttribute("href");
    expect(bCaseHref).toMatch(/\/cases\/[0-9a-f-]{36}/i);
    const bCaseId = bCaseHref!.split("/cases/")[1]!;
    await logout(page);

    // Customer A tries B's case URL → NotFound (404≡403)
    await loginAs(page, SEED_USERS.customerA);
    await page.goto(`/cases/${bCaseId}`);
    await expect(page.getByRole("heading", { name: NOT_FOUND_MESSAGE })).toBeVisible({
      timeout: 20_000,
    });
    await logout(page);

    // Find a T1-assigned case id (seed assigns non-DRAFT customer A cases to T1).
    await loginAs(page, SEED_USERS.teamT1);
    await page.goto("/review");
    await expect(page.getByRole("heading", { name: "Assigned cases" })).toBeVisible({
      timeout: 20_000,
    });
    const t1Href = await page.locator('a[href^="/review/"]').first().getAttribute("href");
    expect(t1Href).toMatch(/\/review\/[0-9a-f-]{36}/i);
    const t1CaseId = t1Href!.split("/review/")[1]!;
    await logout(page);

    // T2 opens T1's case → NotFound
    await loginAs(page, SEED_USERS.teamT2);
    await page.goto(`/review/${t1CaseId}`);
    await expect(page.getByRole("heading", { name: NOT_FOUND_MESSAGE })).toBeVisible({
      timeout: 20_000,
    });
    await logout(page);

    // Customer opens /admin → redirect away from admin
    await loginAs(page, SEED_USERS.customerA);
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/cases/, { timeout: 15_000 });
    await logout(page);

    // Admin without break-glass: no download button on case docs
    await loginAs(page, SEED_USERS.adminX);
    await page.goto("/admin/cases");
    await expect(page.getByTestId("admin-cases-panel")).toBeVisible({ timeout: 20_000 });
    const row = page.getByTestId("admin-case-row").first();
    await expect(row).toBeVisible();
    await expect(row.getByTestId("document-download")).toHaveCount(0);
    // Direct download-url should 403 without break-glass (use first doc id from API list if present).
    const docProbe = await page.evaluate(async () => {
      const list = await fetch("/api/cases?page=1&size=1", { credentials: "include" });
      if (!list.ok) return { status: list.status as number, download: null as number | null };
      const body = (await list.json()) as {
        items: { documents?: { id: string }[] }[];
      };
      const docId = body.items[0]?.documents?.[0]?.id;
      if (!docId) return { status: list.status, download: null };
      const dl = await fetch(`/api/documents/${docId}/download-url`, {
        credentials: "include",
      });
      return { status: list.status, download: dl.status };
    });
    expect(docProbe.status).toBe(200);
    if (docProbe.download !== null) {
      expect(docProbe.download).toBe(403);
    }

    await context.close();
  });
});
