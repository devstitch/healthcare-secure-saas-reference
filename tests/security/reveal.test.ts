import { describe, expect, it } from "vitest";
import { POST as revealInsurance } from "@/app/api/patients/[id]/reveal-insurance/route";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, auditEventsFor, loginAs, makePatient, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-22 re-pointed from the case national-ID reveal to the insurance member ID (docs/07, FH-01). */
const fx = setupSecurityFixtures();
const MEMBER = "INS-REVEAL-77441";

describe("AC reveal", () => {
  it("AC-22 reveal without reason → 400; with reason → value + INSURANCE_REVEALED with reason, no value", async () => {
    const p = await makePatient(fx.prisma, { insuranceMemberId: MEMBER });
    const { cookie } = await loginAs(fx.users.frontDesk.email);
    const call = (body: unknown) =>
      callRoute(revealInsurance, {
        method: "POST",
        url: `http://localhost:3000/api/patients/${p.id}/reveal-insurance`,
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: p.id },
        body: JSON.stringify(body),
      });

    const missing = await call({});
    expect(missing.status).toBe(400);
    expect(await auditEventsFor(fx.prisma, { action: "INSURANCE_REVEALED", patientId: p.id })).toHaveLength(0);

    const ok = await call({ reason: "Verify coverage for today's visit" });
    expect(ok.status).toBe(200);
    expect((await ok.json()).insuranceMemberId).toBe(MEMBER);
    const events = await auditEventsFor(fx.prisma, { action: "INSURANCE_REVEALED", patientId: p.id });
    expect(events).toHaveLength(1);
    expect(events[0]!.reason).toContain("Verify coverage for today's visit");
    expect(events[0]!.reason).not.toContain(MEMBER);
  });
});
