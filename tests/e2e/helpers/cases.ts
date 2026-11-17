import { expect, type Page } from "@playwright/test";

const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/**
 * Creates a fresh DRAFT case as the signed-in customer through the real API, so specs do not
 * depend on (or collide over) seeded cases. Returns the new case id.
 */
export async function createDraftCaseViaApi(page: Page, fullName = `E2E Case ${Date.now()}`): Promise<string> {
  const res = await page.request.post("/api/cases", {
    headers: { Origin: APP_ORIGIN },
    data: {
      fullName,
      dateOfBirth: "1990-04-12",
      phone: "+14155550147",
      address: { line1: "1 Main St", city: "Springfield", country: "US" },
      nationalId: "TEST-E2E-4417",
      reason: "End-to-end test case",
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  const body = (await res.json()) as { id: string };
  return body.id;
}
