import type { Page } from "@playwright/test";

/** Minimal valid CreateCase payload for the customer form. */
export async function fillNewCaseForm(
  page: Page,
  opts?: { fullName?: string; nationalId?: string },
): Promise<void> {
  const fullName = opts?.fullName ?? "Aria E2E Person";
  const nationalId = opts?.nationalId ?? "TEST-E2E-4417";

  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Date of birth").fill("1990-04-12");
  await page.getByLabel("Phone").fill("4155550147");
  await page.getByLabel("Address line 1").fill("1 Main St");
  await page.getByLabel("City").fill("Springfield");
  await page.getByRole("textbox", { name: "Country", exact: true }).fill("US");
  await page.getByLabel("National ID").fill(nationalId);
  // Exact role match avoids strict-mode collisions with other "Reason" labels (F-05).
  await page.getByRole("textbox", { name: "Reason", exact: true }).fill(
    "H15 end-to-end onboarding walkthrough",
  );
}
