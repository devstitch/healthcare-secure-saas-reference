import { describe, expect, it } from "vitest";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { callRoute } from "../helpers/call-route";
import {
  loginAs,
  makeCase,
  makeCleanDocument,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();

describe("AC IDOR documents", () => {
  it("AC-03 Customer A requests download URL for B's document → 404", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerB.id);
    const doc = await makeCleanDocument(fx.prisma, c.id, fx.users.customerB.id);
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie },
      params: { id: doc.id },
    });
    expect(res.status).toBe(404);
  });
});
