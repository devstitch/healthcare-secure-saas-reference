import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

type ApptItem = { id: string; status: string };

/**
 * H19-T5: create/load draft → autosave → reload keeps draft (server) → submit.
 * Uses seeded PT-A REQUESTED appointment that already has a DRAFT intake.
 */
test.describe("H19 intake autosave", () => {
  test("H19-T5 create → autosave → reload keeps draft → submit", async ({ page }) => {
    await loginAs(page, SEED_USERS.ptA);

    const list = await page.request.get("/api/appointments?page=1&size=50");
    expect(list.ok()).toBeTruthy();
    const body = (await list.json()) as { items: ApptItem[] };
    const requested = body.items.find((a) => a.status === "REQUESTED");
    expect(requested, "seeded REQUESTED appointment with DRAFT").toBeTruthy();

    const reason = `H19-T5 reason ${Date.now()}`;

    await page.goto(`/portal/appointments/${requested!.id}/intake`);
    await expect(page.getByTestId("intake-wizard")).toBeVisible();

    const reasonField = page.getByTestId("intake-reason");
    await reasonField.fill(reason);

    await expect(page.getByTestId("intake-save-state")).toHaveText(/Draft saved|Saving/, {
      timeout: 8_000,
    });
    await expect(page.getByTestId("intake-save-state")).toHaveText("Draft saved", {
      timeout: 8_000,
    });

    await page.reload();
    await expect(page.getByTestId("intake-reason")).toHaveValue(reason);

    // Walk remaining steps (symptoms → medications → allergies → history → review)
    for (let i = 0; i < 5; i += 1) {
      await page.getByTestId("intake-next").click();
    }

    await expect(page.getByTestId("intake-review")).toBeVisible();
    await page.getByTestId("intake-confirm-submit").check();
    await page.getByTestId("intake-submit").click();

    await expect(page.getByTestId("intake-submitted")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("intake-locked-banner")).toBeVisible();
  });
});
