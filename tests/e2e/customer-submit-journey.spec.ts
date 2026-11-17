import { expect, test } from "@playwright/test";

const CASE_ID = "4f1c0000-0000-4000-8000-000000000001";

test("H8-T5 Playwright: customer journey DRAFT → upload → SUBMITTED", async ({
  browser,
}) => {
  const context = await browser.newContext();

  let status = "DRAFT";
  let documents: { id: string; name: string; sizeBytes: number; scanStatus: string }[] =
    [];

  await context.route("**/api/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "11111111-1111-4111-8111-111111111111",
        email: "customer.a@example.test",
        role: "CUSTOMER",
      }),
    });
  });

  await context.route(`**/api/cases/${CASE_ID}/documents`, async (route) => {
    if (route.request().method() === "POST") {
      documents = [
        {
          id: "9b2e0000-0000-4000-8000-000000000009",
          name: "id.pdf",
          sizeBytes: 1000,
          scanStatus: "CLEAN",
        },
      ];
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(documents[0]),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: documents }),
    });
  });

  await context.route(`**/api/cases/${CASE_ID}/transitions`, async (route) => {
    status = "SUBMITTED";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: CASE_ID, status }),
    });
  });

  await context.route(`**/api/cases/${CASE_ID}`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: CASE_ID,
        status,
        fullName: "Aria Testperson",
        dateOfBirth: "1990-04-12",
        phone: "+14155550147",
        address: { line1: "1 Main St", city: "Springfield", country: "US" },
        nationalId: "•••• 4417",
        reason: "Onboarding",
        documents,
        allowedActions:
          status === "DRAFT" ? ["update", "upload", "submit"] : [],
        statusHistory: [
          { status: "DRAFT", at: "2026-01-10T12:00:00.000Z" },
          ...(status === "SUBMITTED"
            ? [{ status: "SUBMITTED", at: "2026-01-11T12:00:00.000Z" }]
            : []),
        ],
      }),
    });
  });

  const page = await context.newPage();
  await page.goto(`/cases/${CASE_ID}`);

  await expect(page.getByRole("heading", { name: "Case review" })).toBeVisible();
  await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();

  await page.getByTestId("case-upload-input").setInputFiles({
    name: "id.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 mock"),
  });

  await expect(page.getByTestId("document-list")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("document-item")).toBeVisible();

  await page.getByRole("button", { name: "Submit" }).click();
  await page.getByRole("button", { name: "Confirm submit" }).click();

  await expect(page.getByText("SUBMITTED", { exact: true }).first()).toBeVisible({
    timeout: 10_000,
  });

  await context.close();
});
