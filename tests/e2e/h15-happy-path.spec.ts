import { expect, test, type Page } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { fillNewCaseForm } from "./helpers/case-form";
import { SEED_USERS } from "./helpers/seed-users";

/** CaseStatusBadge renders underscores as spaces. */
function statusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

async function expectStatus(page: Page, status: string): Promise<void> {
  await expect(page.getByText(statusLabel(status), { exact: true }).first()).toBeVisible({
    timeout: 20_000,
  });
}

/**
 * H15-T1 — full Customer → Admin → Team → Customer → Team → Admin walkthrough
 * against the real API (docker / CI). No MSW route mocking.
 */
test.describe("H15 happy path (real API)", () => {
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test("H15-T1 happy-path E2E passes against the real API", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const fullName = `H15 Happy Path ${Date.now()}`;

    // —— Customer A: create → upload → submit ——
    await loginAs(page, SEED_USERS.customerA);
    await page.goto("/cases/new");
    await fillNewCaseForm(page, { fullName });
    await page.getByRole("button", { name: "Create case" }).click();
    await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}/i, { timeout: 30_000 });
    const caseUrl = page.url();
    const caseId = caseUrl.match(/\/cases\/([0-9a-f-]{36})/i)?.[1];
    expect(caseId).toBeTruthy();

    await page.getByTestId("case-upload-input").setInputFiles({
      name: "id-scan.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n% H15 e2e mock pdf\n"),
    });
    await expect(page.getByTestId("document-item")).toBeVisible({ timeout: 30_000 });

    await page.getByRole("button", { name: "Submit" }).click();
    await page.getByRole("button", { name: "Confirm submit" }).click();
    await expectStatus(page, "SUBMITTED");
    await logout(page);

    // —— Admin: assign to T1 ——
    await loginAs(page, SEED_USERS.adminX);
    await page.goto("/admin/cases");
    await expect(page.getByTestId("admin-cases-panel")).toBeVisible({ timeout: 20_000 });
    const row = page.locator('[data-testid="admin-case-row"]', {
      hasText: fullName,
    });
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.getByTestId("open-assign").click();
    await expect(page.getByTestId("assign-dialog")).toBeVisible();
    await page.getByTestId("assignee-select").selectOption({ label: SEED_USERS.teamT1 });
    await page.getByTestId("assign-dialog").getByRole("button", { name: "Assign", exact: true }).click();
    await expect(page.getByTestId("assign-dialog")).toBeHidden({ timeout: 15_000 });
    await logout(page);

    // —— T1: start review → request info ——
    await loginAs(page, SEED_USERS.teamT1);
    await page.goto(`/review/${caseId}`);
    await expect(page.getByRole("heading", { name: "Case review" })).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: "Start review" }).click();
    await page.getByRole("button", { name: "Confirm start review" }).click();
    await expectStatus(page, "IN_REVIEW");

    await page.getByRole("button", { name: "Request info" }).click();
    await page.getByLabel("Message to customer").fill(
      "Please clarify employment dates for verification.",
    );
    await page.getByRole("button", { name: "Confirm request info" }).click();
    await expectStatus(page, "INFO_REQUESTED");
    await logout(page);

    // —— Customer A: respond ——
    await loginAs(page, SEED_USERS.customerA);
    await page.goto(`/cases/${caseId}`);
    await expect(page.getByTestId("info-request-message")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Respond" }).click();
    await page.getByLabel("Your response").fill(
      "Employment started March 2020; still current as of today.",
    );
    await page.getByRole("button", { name: "Send response" }).click();
    await expectStatus(page, "IN_REVIEW");
    await logout(page);

    // —— T1: reveal nationalId → approve ——
    await loginAs(page, SEED_USERS.teamT1);
    await page.goto(`/review/${caseId}`);
    await expect(page.getByTestId("reveal-nationalId")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("reveal-nationalId").click();
    await page.getByTestId("reveal-reason").fill("Verify identity against uploaded ID scan");
    await page.getByTestId("reveal-form").getByRole("button", { name: "Reveal", exact: true }).click();
    await expect(page.getByText("TEST-E2E-4417")).toBeVisible({ timeout: 15_000 });
    // F-05: close the reveal modal before Approve (dialog blocks the transition panel).
    await page.getByRole("button", { name: "Hide now" }).click();
    await expect(page.getByTestId("reveal-dialog")).toHaveCount(0);

    await page.getByRole("button", { name: "Approve" }).click();
    await page.getByLabel("Approval reason").fill(
      "Documents and identity checks are complete.",
    );
    await page.getByRole("button", { name: "Confirm approve" }).click();
    await expectStatus(page, "APPROVED");
    await logout(page);

    // —— Admin: close + audit ——
    await loginAs(page, SEED_USERS.adminX);
    await page.goto("/admin/cases");
    const approvedRow = page.locator('[data-testid="admin-case-row"]', {
      hasText: fullName,
    });
    await expect(approvedRow).toBeVisible({ timeout: 20_000 });
    await approvedRow.getByTestId("close-case").click();
    await expect(approvedRow.getByText("CLOSED", { exact: true })).toBeVisible({
      timeout: 20_000,
    });

    await page.goto("/admin/audit");
    await expect(page.getByTestId("admin-audit-panel")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("audit-row").first()).toBeVisible();
    // Spot-check that key workflow actions appear somewhere in the first page.
    const auditText = await page.getByTestId("admin-audit-panel").innerText();
    expect(auditText).toMatch(/CASE_|AUTH_|DOCUMENT_|FIELD_REVEALED|STATUS/i);

    await context.close();
  });
});
