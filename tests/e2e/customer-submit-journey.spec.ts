import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import { createDraftCaseViaApi } from "./helpers/cases";
import { SEED_USERS } from "./helpers/seed-users";

/** Real API end to end: a fresh DRAFT case, a real PDF upload, then submit. */
test("H8-T5 Playwright: customer journey DRAFT → upload → SUBMITTED", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await loginAs(page, SEED_USERS.customerA);
  const caseId = await createDraftCaseViaApi(page, `H8-T5 Journey ${Date.now()}`);

  await page.goto(`/cases/${caseId}`);
  await expect(page.getByRole("heading", { name: "Your case" })).toBeVisible();
  await expect(page.getByTestId("status-badge")).toHaveText("DRAFT");

  await page.getByTestId("case-upload-input").setInputFiles({
    name: "id.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n% e2e test document\n%%EOF\n"),
  });

  await expect(page.getByTestId("document-list")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("document-item")).toBeVisible();

  await page.getByRole("button", { name: "Submit" }).click();
  await page.getByRole("button", { name: "Confirm submit" }).click();

  await expect(page.getByTestId("status-badge")).toHaveText("SUBMITTED", { timeout: 10_000 });

  await context.close();
});
