import { expect, test } from "@playwright/test";
import { loginAs, logout } from "./helpers/auth";
import { SEED_USERS } from "./helpers/seed-users";

/**
 * H23-T1 (HC-01): CL-2 opening PT-A chart → Not Found; no chart markup.
 */
test.describe("H23 chart access", () => {
  test("H23-T1 CL-2 opening PT-A chart → Not Found; no patient-chart markup", async ({
    page,
  }) => {
    await loginAs(page, SEED_USERS.cl1);
    // State-changing API calls need the app Origin (withApi Origin check); page.request does not
    // send one by itself, so without it the search was refused and the test never got an id.
    const search = await page.request.post("/api/patients/search", {
      data: { mrn: "MRN-TEST-000001" },
      headers: { Origin: new URL(page.url()).origin },
    });
    expect(search.ok()).toBeTruthy();
    const hits = (await search.json()) as Array<{ id: string }>;
    expect(hits[0]?.id).toBeTruthy();
    const ptAId = hits[0]!.id;

    await logout(page);
    await loginAs(page, SEED_USERS.cl2);

    const res = await page.goto(`/care/patients/${ptAId}`);
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId("patient-chart")).toHaveCount(0);
    const html = await page.content();
    expect(html).not.toMatch(/data-testid="patient-chart"/);
    expect(html).not.toMatch(/PHI-CANARY-MED-7731/);
  });
});
