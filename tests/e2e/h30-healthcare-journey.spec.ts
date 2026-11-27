import { expect, test, type Page } from "@playwright/test";
import {
  completeStepUpDialog,
  loginAs,
  logout,
  stepUpApi,
} from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

const PT_A_MRN = "MRN-TEST-000001";
const PT_A_NAME = "PHI-CANARY-NAME";

type ApptItem = { id: string; status: string; scheduledAt: string; patientId?: string };

async function resolvePtAId(page: Page): Promise<string> {
  // withApi's Origin check refuses state-changing calls without the app Origin.
  const search = await page.request.post("/api/patients/search", {
    data: { mrn: PT_A_MRN },
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(search.ok()).toBeTruthy();
  const hits = (await search.json()) as Array<{ id: string }>;
  expect(hits[0]?.id).toBeTruthy();
  return hits[0]!.id;
}

/**
 * H30-T4 — end-to-end healthcare demo path across roles.
 * Uses seeded PT-A / FD-1 / CL-1 / CL-2 / PO-1 / AD-1.
 */
test.describe("H30 healthcare journey", () => {
  test("H30-T4 full role journey passes", async ({ page }) => {
    test.setTimeout(240_000);

    // --- PT-A: complete intake on REQUESTED appointment (or create via walk if already submitted) ---
    await loginAs(page, SEED_USERS.ptA);
    const apptList = await page.request.get("/api/appointments?page=1&size=50");
    expect(apptList.ok()).toBeTruthy();
    const appts = (await apptList.json()) as { items: ApptItem[] };
    const intakeAppt = appts.items.find((a) => a.status === "REQUESTED");
    if (intakeAppt) {
      await page.goto(`/portal/appointments/${intakeAppt.id}/intake`);
      // The wizard wraps the submitted view too, so branch on its status, not its visibility
      // (an already-submitted intake, e.g. after H19-T5, has a read-only reason and fill() hangs).
      const wizard = page.getByTestId("intake-wizard");
      await expect(wizard).toBeVisible({ timeout: 15_000 });
      if ((await wizard.getAttribute("data-intake-status")) === "DRAFT") {
        await page.getByTestId("intake-reason").fill(`H30 journey reason ${Date.now()}`);
        for (let i = 0; i < 5; i += 1) {
          await page.getByTestId("intake-next").click();
        }
        await expect(page.getByTestId("intake-review")).toBeVisible();
        await page.getByTestId("intake-confirm-submit").check();
        await page.getByTestId("intake-submit").click();
        await expect(page.getByTestId("intake-submitted")).toBeVisible({ timeout: 15_000 });
      } else {
        // The submitted view contains the locked banner, so .or() matches both: take the first.
        await expect(
          page.getByTestId("intake-locked-banner").or(page.getByTestId("intake-submitted")).first(),
        ).toBeVisible();
      }
    } else {
      // Seed DRAFT already submitted by a prior e2e — continue with SUBMITTED/REVIEWED.
      await page.goto("/portal");
      await expect(page.getByTestId("patient-portal")).toBeVisible();
    }
    await logout(page);

    // --- FD-1: check in a SCHEDULED appointment ---
    await loginAs(page, SEED_USERS.fd1);
    const schedList = await page.request.get(
      "/api/appointments?page=1&size=50&status=SCHEDULED",
    );
    expect(schedList.ok()).toBeTruthy();
    const schedBody = (await schedList.json()) as { items: ApptItem[] };
    const scheduled = schedBody.items[0];
    expect(scheduled, "SCHEDULED appointment for check-in").toBeTruthy();
    const date = scheduled!.scheduledAt.slice(0, 10);
    await page.goto(`/desk/schedule?range=day&date=${date}`);
    await expect(page.getByTestId("schedule-board")).toBeVisible();
    const row = page.locator(`[data-testid="schedule-row"][data-status="SCHEDULED"]`).first();
    await expect(row).toBeVisible();
    await row.getByTestId("appt-action-CHECK_IN").click();
    await expect(
      page.locator(`[data-testid="schedule-row"][data-status="CHECKED_IN"]`).first(),
    ).toBeVisible({ timeout: 15_000 });
    await logout(page);

    // --- CL-1: chart — review intake (if needed), note, share lab, AI summary ---
    await loginAs(page, SEED_USERS.cl1);
    const ptAId = await resolvePtAId(page);
    await page.goto(`/care/patients/${ptAId}`);
    await expect(page.getByTestId("patient-chart")).toBeVisible();

    await page.getByTestId("chart-tab-intake").click();
    await expect(page.getByTestId("chart-intake-panel")).toBeVisible();
    const markReviewed = page.getByTestId("intake-mark-reviewed");
    if (await markReviewed.isVisible().catch(() => false)) {
      await markReviewed.click();
      await expect(markReviewed).toHaveCount(0, { timeout: 10_000 });
    }

    await page.getByTestId("chart-tab-notes").click();
    await page.getByTestId("note-body").fill(`H30 clinician note ${Date.now()}`);
    await page.getByTestId("note-create-submit").click();
    await expect(page.getByTestId("note-row").first()).toBeVisible({ timeout: 10_000 });

    await page.getByTestId("chart-tab-documents").click();
    await expect(page.getByTestId("chart-documents-panel")).toBeVisible();
    const labRow = page
      .locator('[data-testid="chart-document-row"]')
      .filter({ hasText: /LAB/i })
      .first();
    await expect(labRow).toBeVisible();
    const shareBtn = labRow.getByTestId("doc-share");
    if (await shareBtn.isVisible().catch(() => false)) {
      await shareBtn.click();
      await page.getByTestId("share-confirm").click();
      await expect(labRow.getByTestId("shared-badge")).toBeVisible({ timeout: 10_000 });
    } else {
      await expect(labRow.getByTestId("shared-badge").or(labRow.getByTestId("doc-unshare"))).toBeVisible();
    }

    // AI summary on intake tab (mock vendor).
    await page.getByTestId("chart-tab-intake").click();
    const summarise = page.getByTestId("ai-summarise");
    if (await summarise.isVisible().catch(() => false)) {
      await summarise.click();
      const notice = page.getByTestId("ai-summary-notice");
      if (await notice.isVisible().catch(() => false)) {
        await page.getByTestId("ai-summary-proceed").click();
      }
      await expect(page.getByTestId("ai-summary-draft")).toBeVisible({ timeout: 20_000 });
      await page.getByTestId("ai-summary-accept").click();
      await expect(page.getByTestId("ai-summary-accepted")).toBeVisible({ timeout: 15_000 });
    }
    await logout(page);

    // --- PT-A: shared document + access report ---
    await loginAs(page, SEED_USERS.ptA);
    await page.goto("/portal/documents");
    await expect(page.getByTestId("documents-panel")).toBeVisible();
    await expect(page.getByTestId("document-row").first()).toBeVisible();
    await page.goto("/portal/access-report");
    await expect(page.getByTestId("access-report-panel")).toBeVisible();
    await expect(page.getByTestId("access-report-row").first()).toBeVisible({ timeout: 10_000 });
    await logout(page);

    // --- CL-2: PT-A chart → Not Found ---
    await loginAs(page, SEED_USERS.cl2);
    const denied = await page.goto(`/care/patients/${ptAId}`);
    expect(denied?.status()).toBe(404);
    await expect(page.getByTestId("patient-chart")).toHaveCount(0);

    // --- CL-2: emergency access ---
    await page.goto("/care/emergency-access");
    await expect(page.getByTestId("emergency-access-form")).toBeVisible();
    await page.getByTestId("emergency-mrn").fill(PT_A_MRN);
    await page
      .getByTestId("emergency-reason")
      .fill("Acute chest pain — need immediate chart for triage now");
    await page.getByTestId("emergency-access-submit").click();
    await expect(page).toHaveURL(new RegExp(`/care/patients/${ptAId}`), { timeout: 20_000 });
    await expect(page.getByTestId("patient-chart")).toBeVisible();
    await logout(page);

    // --- PO-1: review emergency grant ---
    await loginAs(page, SEED_USERS.po1);
    await page.goto("/privacy/emergency-access");
    await expect(page.getByTestId("privacy-emergency-queue")).toBeVisible({ timeout: 15_000 });
    const grant = page.getByTestId("privacy-emergency-item").first();
    await expect(grant).toBeVisible();
    await grant.getByTestId("privacy-em-toggle").click();
    await page.getByTestId("privacy-em-outcome-APPROPRIATE").check();
    await page.getByTestId("privacy-em-notes").fill("Clinical emergency consistent with reason.");
    await page.getByTestId("privacy-em-submit").click();
    await expect(page.getByTestId("privacy-emergency-empty")).toBeVisible({ timeout: 15_000 });
    await logout(page);

    // --- AD-1: remove CL-1 from PT-A care team (step-up) ---
    await loginAs(page, SEED_USERS.ad1);
    await stepUpApi(page, SEED_USERS.ad1);
    await page.goto("/admin/care-team");
    await expect(page.getByTestId("admin-care-team-panel")).toBeVisible();
    await page.getByTestId("admin-pt-name").fill(PT_A_NAME);
    await page.getByTestId("admin-pt-mrn").fill(PT_A_MRN);
    await page.getByTestId("admin-pt-lookup").click();
    await expect(page.getByTestId("admin-patient-ref")).toBeVisible({ timeout: 10_000 });
    // Ended assignments stay listed as "(inactive)" history, so match only the active row.
    const assignment = page
      .locator('[data-testid="care-assignment-row"][data-active="true"]')
      .filter({ hasText: /CL-1|cl-1/i })
      .first();
    if (await assignment.isVisible().catch(() => false)) {
      await assignment.getByTestId("care-remove").click();
      if (await page.getByTestId("step-up-dialog").isVisible().catch(() => false)) {
        await completeStepUpDialog(page, SEED_USERS.ad1);
      }
      await expect(assignment).toHaveCount(0, { timeout: 15_000 });
    } else {
      // Already removed — remove via API with step-up already done.
      const team = await page.request.get(
        `/api/admin/care-team?patientId=${encodeURIComponent(ptAId)}`,
      );
      if (team.ok()) {
        const body = (await team.json()) as {
          assignments: Array<{ id: string; staffDisplayName?: string; active: boolean }>;
        };
        const row = body.assignments.find(
          (a) => a.active && (a.staffDisplayName ?? "").toUpperCase().includes("CL-1"),
        );
        if (row) {
          const del = await page.request.delete(`/api/admin/care-team/${row.id}`, {
            headers: { Origin: new URL(page.url()).origin },
          });
          expect(del.ok() || del.status() === 404).toBeTruthy();
        }
      }
    }
    await logout(page);

    // --- CL-1: loses access to PT-A ---
    await loginAs(page, SEED_USERS.cl1);
    const lost = await page.goto(`/care/patients/${ptAId}`);
    expect(lost?.status()).toBe(404);
    await expect(page.getByTestId("patient-chart")).toHaveCount(0);
  });
});
