import { describe, expect, it } from "vitest";
import { POST as revealPost } from "@/app/api/cases/[id]/reveal/route";
import { callRoute } from "../helpers/call-route";
import {
  ORIGIN,
  auditEventsFor,
  loginAs,
  makeCase,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();
const NID = "AB-1234-4417";

describe("AC reveal", () => {
  it("AC-22 reveal without reason → 400; with reason → value + FIELD_REVEALED", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, {
      assignedToId: fx.users.teamT1.id,
      status: "IN_REVIEW",
      nationalId: NID,
    });
    const { cookie } = await loginAs(fx.users.teamT1.email);

    const missing = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId" }),
    });
    expect(missing.status).toBe(400);

    const ok = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(ok.status).toBe(200);
    expect((await ok.json()).value).toBe(NID);
    const events = await auditEventsFor(fx.prisma, { action: "FIELD_REVEALED" });
    expect(events[0]?.reason).toContain("Need to verify identity");
    expect(events[0]?.reason).not.toContain(NID);
  });
});
