import { describe, expect, it } from "vitest";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { callRoute } from "../helpers/call-route";
import { deniedFor, loginAs, makeClinicalDocument, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-03 re-pointed to clinical documents (docs/07, FH-01). */
const fx = setupSecurityFixtures();

describe("AC IDOR documents", () => {
  it("AC-03 Patient A requests a download URL for B's document → 404 + ACCESS_DENIED", async () => {
    const doc = await makeClinicalDocument(fx.prisma, fx.patients.patientB.id, fx.users.customerB.id, {
      sharedWithPatient: true,
    });
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie },
      params: { id: doc.id },
    });
    expect(res.status).toBe(404);
    expect(await res.text()).not.toMatch(/X-Amz|patients\//);
    expect((await deniedFor(fx.prisma, fx.users.customerA.id, doc.id)).length).toBeGreaterThanOrEqual(1);
  });
});
