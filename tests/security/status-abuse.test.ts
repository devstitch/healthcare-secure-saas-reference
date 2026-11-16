import { describe, expect, it } from "vitest";
import { POST as transitionPost } from "@/app/api/cases/[id]/transitions/route";
import { callRoute } from "../helpers/call-route";
import {
  ORIGIN,
  auditEventsFor,
  loginAs,
  makeCase,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();

describe("AC status abuse", () => {
  it("AC-06 Customer moves own case SUBMITTED → APPROVED → 403 + ACCESS_DENIED", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, { status: "SUBMITTED" });
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "APPROVED", reason: "I approve myself!!" }),
    });
    expect(res.status).toBe(403);
    const denied = await auditEventsFor(fx.prisma, { action: "ACCESS_DENIED" });
    expect(denied.length).toBeGreaterThanOrEqual(1);
    const row = await fx.prisma.case.findUniqueOrThrow({ where: { id: c.id } });
    expect(row.status).toBe("SUBMITTED");
  });
});
