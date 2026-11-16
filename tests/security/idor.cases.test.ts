import { describe, expect, it } from "vitest";
import { GET as listGet } from "@/app/api/cases/route";
import { GET as getOne } from "@/app/api/cases/[id]/route";
import { callRoute } from "../helpers/call-route";
import {
  auditEventsFor,
  loginAs,
  makeCase,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();

describe("AC IDOR cases", () => {
  it("AC-01 Customer A GET /api/cases/{B} → 404 + ACCESS_DENIED", async () => {
    const bCase = await makeCase(fx.prisma, fx.users.customerB.id);
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(getOne, {
      url: `http://localhost:3000/api/cases/${bCase.id}`,
      headers: { cookie },
      params: { id: bCase.id },
    });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain(bCase.id);
    expect(JSON.stringify(body)).not.toContain("Security Fixture");
    const denied = await auditEventsFor(fx.prisma, { action: "ACCESS_DENIED" });
    expect(denied.length).toBeGreaterThanOrEqual(1);
    expect(denied[0]?.actorId).toBe(fx.users.customerA.id);
    expect(denied[0]?.resourceId).toBe(bCase.id);
  });

  it("AC-02 Customer A list returns only A's cases across all pages", async () => {
    await makeCase(fx.prisma, fx.users.customerA.id);
    await makeCase(fx.prisma, fx.users.customerA.id);
    await makeCase(fx.prisma, fx.users.customerB.id);
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(listGet, {
      url: "http://localhost:3000/api/cases?page=1&size=50",
      headers: { cookie },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items).toHaveLength(2);
    for (const item of body.items) {
      expect(item.ownerId === undefined || item.ownerId === fx.users.customerA.id).toBe(true);
    }
    const ids = body.items.map((c: { id: string }) => c.id);
    const bCases = await fx.prisma.case.findMany({
      where: { ownerId: fx.users.customerB.id },
    });
    for (const b of bCases) {
      expect(ids).not.toContain(b.id);
    }
  });

  it("AC-04 Team T2 opens a case assigned to T1 → 404", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, {
      assignedToId: fx.users.teamT1.id,
      status: "IN_REVIEW",
    });
    const { cookie } = await loginAs(fx.users.teamT2.email);
    const res = await callRoute(getOne, {
      url: `http://localhost:3000/api/cases/${c.id}`,
      headers: { cookie },
      params: { id: c.id },
    });
    expect(res.status).toBe(404);
  });
});
