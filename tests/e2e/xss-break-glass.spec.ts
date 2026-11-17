import { expect, test } from "@playwright/test";

const CASE_ID = "4f1c0000-0000-4000-8000-000000000001";

test("H14-T4 Playwright stored XSS: break-glass reason renders as text; no dialog fires (AC-18)", async ({
  browser,
}) => {
  const context = await browser.newContext();
  let dialogFired = false;

  await context.route("**/api/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "33333333-3333-4333-8333-333333333333",
        email: "admin.a@example.test",
        role: "ADMIN",
      }),
    });
  });

  await context.route("**/api/cases?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [
          {
            id: CASE_ID,
            status: "IN_REVIEW",
            fullName: "Aria Testperson",
            dateOfBirth: "1990",
            phone: "••• ••• •• 47",
            address: { city: "Springfield", country: "US" },
            nationalId: "•••• 4417",
            reason: "Onboarding",
            ownerId: "11111111-1111-4111-8111-111111111111",
            assignedToId: null,
            documents: [],
            allowedActions: ["assign"],
          },
        ],
        page: 1,
        size: 50,
        total: 1,
      }),
    });
  });

  await context.route("**/api/admin/break-glass", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      }),
    });
  });

  const page = await context.newPage();
  page.on("dialog", () => {
    dialogFired = true;
  });

  await page.goto("/admin/cases");
  await expect(page.getByTestId("admin-cases-panel")).toBeVisible();
  await page.getByTestId("open-break-glass").click();

  const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>';
  await page.getByTestId("break-glass-reason").fill(`${xss} emergency review needed now`);
  await page.getByTestId("break-glass-submit").click();

  const bannerReason = page.getByTestId("break-glass-banner-reason");
  await expect(bannerReason).toBeVisible();
  await expect(bannerReason).toContainText("<script>");
  // Must be text, not executed markup
  expect(await bannerReason.locator("script").count()).toBe(0);
  expect(await bannerReason.locator("img").count()).toBe(0);
  expect(dialogFired).toBe(false);

  await context.close();
});
