import { describe, expect, it } from "vitest";
import { POST as transition } from "@/app/api/appointments/[id]/transitions/route";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, deniedFor, loginAs, makeAppointment, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-06 re-pointed to the appointment state machine (docs/07, FH-01). */
const fx = setupSecurityFixtures();

describe("AC status abuse", () => {
  it("AC-06 Patient marks own CHECKED_IN appointment COMPLETE → 403 + ACCESS_DENIED; status unchanged", async () => {
    const appt = await makeAppointment(fx.prisma, fx.patients.patientA.id, fx.users.teamT1.id, "CHECKED_IN");
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(transition, {
      method: "POST",
      url: `http://localhost:3000/api/appointments/${appt.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: appt.id },
      body: JSON.stringify({ action: "COMPLETE" }),
    });
    expect(res.status).toBe(403);
    expect((await deniedFor(fx.prisma, fx.users.customerA.id, appt.id)).length).toBeGreaterThanOrEqual(1);
    const row = await fx.prisma.appointment.findUniqueOrThrow({ where: { id: appt.id } });
    expect(row.status).toBe("CHECKED_IN");
  });
});
