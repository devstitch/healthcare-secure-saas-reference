import { describe, expect, it } from "vitest";
import { GET as getPatient } from "@/app/api/patients/[id]/route";
import { GET as getChart } from "@/app/api/patients/[id]/chart/route";
import { GET as listAppointments } from "@/app/api/appointments/route";
import { callRoute } from "../helpers/call-route";
import { deniedFor, loginAs, makeAppointment, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-01 / AC-02 / AC-04 re-pointed from /api/cases to the patient record (docs/07, FH-01). */
const fx = setupSecurityFixtures();

describe("AC IDOR patients", () => {
  it("AC-01 Patient A GET /api/patients/{B} → 404 + ACCESS_DENIED, no B data in the body", async () => {
    const b = fx.patients.patientB;
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(getPatient, {
      url: `http://localhost:3000/api/patients/${b.id}`,
      headers: { cookie },
      params: { id: b.id },
    });
    expect(res.status).toBe(404);
    const text = await res.text();
    expect(text).not.toContain(b.id);
    expect(text).not.toContain(b.legalName);
    expect(text).not.toContain(b.mrn);
    const denied = await deniedFor(fx.prisma, fx.users.customerA.id, b.id);
    expect(denied.length).toBeGreaterThanOrEqual(1);
  });

  it("AC-02 Patient A appointment list returns only A's appointments across all pages", async () => {
    const a1 = await makeAppointment(fx.prisma, fx.patients.patientA.id, fx.users.teamT1.id);
    const a2 = await makeAppointment(fx.prisma, fx.patients.patientA.id, fx.users.teamT1.id);
    const b1 = await makeAppointment(fx.prisma, fx.patients.patientB.id, fx.users.teamT2.id);
    const { cookie } = await loginAs(fx.users.customerA.email);
    const ids: string[] = [];
    for (let page = 1; page <= 20; page++) {
      const res = await callRoute(listAppointments, {
        url: `http://localhost:3000/api/appointments?page=${page}&size=50`,
        headers: { cookie },
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { items: Array<{ id: string }>; total: number };
      ids.push(...body.items.map((i) => i.id));
      if (ids.length >= body.total || body.items.length === 0) break;
    }
    expect(ids).toEqual(expect.arrayContaining([a1.id, a2.id]));
    expect(ids).not.toContain(b1.id);
    const bIds = (await fx.prisma.appointment.findMany({ where: { patientId: fx.patients.patientB.id } })).map((x) => x.id);
    for (const id of bIds) expect(ids).not.toContain(id);
  });

  it("AC-04 Clinician T2 (not on A's care team) opens A's chart → 404 + ACCESS_DENIED", async () => {
    const a = fx.patients.patientA;
    const { cookie } = await loginAs(fx.users.teamT2.email);
    const res = await callRoute(getChart, {
      url: `http://localhost:3000/api/patients/${a.id}/chart`,
      headers: { cookie },
      params: { id: a.id },
    });
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain(a.legalName);
    expect((await deniedFor(fx.prisma, fx.users.teamT2.id, a.id)).length).toBeGreaterThanOrEqual(1);
  });
});
