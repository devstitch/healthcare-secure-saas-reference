import { describe, expect, it } from "vitest";
import { PATCH as patchPatient } from "@/app/api/patients/[id]/route";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, loginAs, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-05 re-pointed to the patient record (docs/07, FH-01). */
const fx = setupSecurityFixtures();

describe("AC mass assignment", () => {
  it("AC-05 Patient PATCH with mrn/userId/legalName/role/legalHold → 400; DB unchanged", async () => {
    const before = await fx.prisma.patient.findUniqueOrThrow({ where: { id: fx.patients.patientA.id } });
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(patchPatient, {
      method: "PATCH",
      url: `http://localhost:3000/api/patients/${before.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: before.id },
      body: JSON.stringify({
        version: before.version,
        phone: "+15550009999",
        mrn: "MRN-TEST-000001",
        userId: fx.users.customerB.id,
        legalName: "Hacked",
        legalHold: true,
        role: "ADMIN",
      }),
    });
    expect(res.status).toBe(400);
    const after = await fx.prisma.patient.findUniqueOrThrow({ where: { id: before.id } });
    expect(after).toEqual(before);
  });
});
