import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

type ApptItem = {
  id: string;
  status: string;
  scheduledAt: string;
  version: number;
};

/**
 * H22-T5: schedule view → check-in → status updated.
 */
test.describe("H22 schedule check-in", () => {
  test("H22-T5 schedule → check-in → status updated", async ({ page }) => {
    await loginAs(page, SEED_USERS.fd1);

    const list = await page.request.get(
      "/api/appointments?page=1&size=50&status=SCHEDULED",
    );
    expect(list.ok()).toBeTruthy();
    const body = (await list.json()) as { items: ApptItem[] };
    const scheduled = body.items[0];
    expect(scheduled, "seeded SCHEDULED appointment").toBeTruthy();

    const date = scheduled!.scheduledAt.slice(0, 10);
    await page.goto(`/desk/schedule?range=day&date=${date}`);
    await expect(page.getByTestId("schedule-board")).toBeVisible();

    const row = page.locator(`[data-testid="schedule-row"][data-status="SCHEDULED"]`).first();
    await expect(row).toBeVisible();
    await row.getByTestId("appt-action-CHECK_IN").click();

    await expect(
      page.locator(`[data-testid="schedule-row"][data-status="CHECKED_IN"]`).first(),
    ).toBeVisible({ timeout: 10_000 });

    const again = await page.request.get(`/api/appointments?page=1&size=50&date=${date}`);
    const againBody = (await again.json()) as { items: ApptItem[] };
    const updated = againBody.items.find((i) => i.id === scheduled!.id);
    expect(updated?.status).toBe("CHECKED_IN");
  });
});
