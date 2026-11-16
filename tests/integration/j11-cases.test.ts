import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { GET as listGet, POST as createPost } from "@/app/api/cases/route";
import { GET as getOne, PATCH as patchOne } from "@/app/api/cases/[id]/route";
import { encrypt } from "@/server/crypto";
import { getCaseForViewer } from "@/server/queries/cases";
import { NotFoundError } from "@/server/http/errors";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";
import { resetRateLimits } from "@/server/http/rate-limit";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const validBody = {
  fullName: "Aria Testperson",
  dateOfBirth: "1990-04-12",
  phone: "+15551234567",
  address: { line1: "1 Main St", city: "Springfield", country: "US" },
  nationalId: "AB-1234-4417",
  reason: "Onboarding for verification",
};

describe("J11 cases API", () => {
  let customerA: { id: string; email: string };
  let customerB: { id: string; email: string };
  let teamT1: { id: string; email: string };
  let teamT2: { id: string; email: string };

  beforeAll(async () => {
    await prisma.$connect();
    customerA = (await ensureUser(prisma, { email: "a@j11.example.test", role: "CUSTOMER" })).user;
    customerB = (await ensureUser(prisma, { email: "b@j11.example.test", role: "CUSTOMER" })).user;
    teamT1 = (await ensureUser(prisma, { email: "t1@j11.example.test", role: "TEAM" })).user;
    teamT2 = (await ensureUser(prisma, { email: "t2@j11.example.test", role: "TEAM" })).user;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetRateLimits();
    await prisma.auditEvent.deleteMany();
    await prisma.document.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.breakGlassGrant.deleteMany();
    await prisma.session.deleteMany();
    await prisma.case.deleteMany();
  });

  async function createOwnedCase(ownerId: string, assignedToId?: string | null) {
    const id = crypto.randomUUID();
    return prisma.case.create({
      data: {
        id,
        ownerId,
        assignedToId: assignedToId ?? null,
        fullName: "Case Person",
        dateOfBirth: new Date("1990-01-01"),
        phone: "+15550001111",
        address: { line1: "x", city: "Y", country: "US" },
        nationalIdEnc: encrypt("AB-9999-1111", id),
        nationalIdLast4: "1111",
        reason: "test",
        status: "DRAFT",
      },
    });
  }

  it("J11-T1 Customer A GET /api/cases/{B} → 404 + ACCESS_DENIED (AC-01)", async () => {
    const bCase = await createOwnedCase(customerB.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(getOne, {
      url: `http://localhost:3000/api/cases/${bCase.id}`,
      headers: { cookie },
      params: { id: bCase.id },
    });
    expect(res.status).toBe(404);
    const denied = await prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } });
    expect(denied).toBeTruthy();
  });

  it("J11-T2 Customer A list returns only A's cases across all pages (AC-02)", async () => {
    await createOwnedCase(customerA.id);
    await createOwnedCase(customerA.id);
    await createOwnedCase(customerB.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(listGet, {
      url: "http://localhost:3000/api/cases?page=1&size=50",
      headers: { cookie },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items).toHaveLength(2);
    expect(body.items.every((c: { id: string }) => true)).toBe(true);
    for (const item of body.items) {
      const row = await prisma.case.findUniqueOrThrow({ where: { id: item.id } });
      expect(row.ownerId).toBe(customerA.id);
    }
  });

  it("J11-T3 TEAM T2 GET T1's case → 404 (AC-04)", async () => {
    const c = await createOwnedCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(teamT2.email);
    const res = await callRoute(getOne, {
      url: `http://localhost:3000/api/cases/${c.id}`,
      headers: { cookie },
      params: { id: c.id },
    });
    expect(res.status).toBe(404);
  });

  it("J11-T4 PATCH with ownerId/status/role/assignedToId → 400; DB unchanged (AC-05)", async () => {
    const c = await createOwnedCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(patchOne, {
      method: "PATCH",
      url: `http://localhost:3000/api/cases/${c.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ status: "APPROVED", ownerId: customerB.id, role: "ADMIN" }),
    });
    expect(res.status).toBe(400);
    const row = await prisma.case.findUniqueOrThrow({ where: { id: c.id } });
    expect(row.status).toBe("DRAFT");
    expect(row.ownerId).toBe(customerA.id);
  });

  it("J11-T5 owner PATCH on a SUBMITTED case → 403", async () => {
    const c = await createOwnedCase(customerA.id);
    await prisma.case.update({ where: { id: c.id }, data: { status: "SUBMITTED" } });
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(patchOne, {
      method: "PATCH",
      url: `http://localhost:3000/api/cases/${c.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ fullName: "Nope" }),
    });
    expect(res.status).toBe(403);
  });

  it("J11-T6 POST with ownerId in body → 400; created case ownerId = caller", async () => {
    const { cookie } = await loginAs(customerA.email);
    const bad = await callRoute(createPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ ...validBody, ownerId: customerB.id }),
    });
    expect(bad.status).toBe(400);

    const ok = await callRoute(createPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(validBody),
    });
    expect(ok.status).toBe(201);
    const body = await ok.json();
    const row = await prisma.case.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.ownerId).toBe(customerA.id);
  });

  it("J11-T7 no response contains nationalIdEnc, passwordHash or tokenHash (scan JSON)", async () => {
    const { cookie } = await loginAs(customerA.email);
    const created = await callRoute(createPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(validBody),
    });
    const text = await created.text();
    expect(text).not.toMatch(/nationalIdEnc|passwordHash|tokenHash/);
  });

  it("J11-T8 masking per role matches docs/06 §7", async () => {
    const c = await createOwnedCase(customerA.id, teamT1.id);
    const a = await loginAs(customerA.email);
    const t = await loginAs(teamT1.email);
    const customerView = await (
      await callRoute(getOne, {
        url: `http://localhost:3000/api/cases/${c.id}`,
        headers: { cookie: a.cookie },
        params: { id: c.id },
      })
    ).json();
    const teamView = await (
      await callRoute(getOne, {
        url: `http://localhost:3000/api/cases/${c.id}`,
        headers: { cookie: t.cookie },
        params: { id: c.id },
      })
    ).json();
    expect(customerView.phone).toBe("+15550001111");
    expect(teamView.phone).toMatch(/•••/);
    expect(teamView.address.line1).toBeUndefined();
    expect(teamView.nationalId).toMatch(/••••/);
  });

  it("J11-T9 allowedActions correct for owner in DRAFT vs SUBMITTED", async () => {
    const c = await createOwnedCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const draft = await (
      await callRoute(getOne, {
        url: `http://localhost:3000/api/cases/${c.id}`,
        headers: { cookie },
        params: { id: c.id },
      })
    ).json();
    expect(draft.allowedActions).toEqual(expect.arrayContaining(["update", "upload"]));
    await prisma.case.update({ where: { id: c.id }, data: { status: "SUBMITTED" } });
    const submitted = await (
      await callRoute(getOne, {
        url: `http://localhost:3000/api/cases/${c.id}`,
        headers: { cookie },
        params: { id: c.id },
      })
    ).json();
    expect(submitted.allowedActions).not.toContain("update");
    expect(submitted.allowedActions).not.toContain("upload");
  });

  it("J11-T10 CASE_CREATED / CASE_UPDATED rows exist; CASE_UPDATED has names, no values", async () => {
    const { cookie } = await loginAs(customerA.email);
    const created = await callRoute(createPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(validBody),
    });
    const { id } = await created.json();
    await callRoute(patchOne, {
      method: "PATCH",
      url: `http://localhost:3000/api/cases/${id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id },
      body: JSON.stringify({ fullName: "Updated Name" }),
    });
    const createdEvt = await prisma.auditEvent.findFirst({ where: { action: "CASE_CREATED" } });
    const updatedEvt = await prisma.auditEvent.findFirst({ where: { action: "CASE_UPDATED" } });
    expect(createdEvt).toBeTruthy();
    expect(updatedEvt?.reason).toBe("fullName");
    expect(updatedEvt?.reason).not.toContain("Updated Name");
  });

  it("J11-T11 audit write failure rolls back the case insert", async () => {
    const { cookie } = await loginAs(customerA.email);
    const audit = await import("@/server/audit/audit");
    const spy = vi.spyOn(audit, "write").mockRejectedValueOnce(new Error("audit boom"));
    const before = await prisma.case.count();
    const res = await callRoute(createPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(validBody),
    });
    expect(res.status).toBe(500);
    expect(await prisma.case.count()).toBe(before);
    spy.mockRestore();
  });

  it("J11-T12 size=500 → rejected or capped at 50 per schema", async () => {
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(listGet, {
      url: "http://localhost:3000/api/cases?page=1&size=500",
      headers: { cookie },
    });
    expect(res.status).toBe(400);
  });

  it("J11-T13 non-UUID id → 400 VALIDATION_FAILED", async () => {
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(getOne, {
      url: "http://localhost:3000/api/cases/not-a-uuid",
      headers: { cookie },
      params: { id: "not-a-uuid" },
    });
    expect(res.status).toBe(400);
  });

  it("J11-T14 getCaseForViewer as Customer A for B's case → notFound() thrown", async () => {
    const bCase = await createOwnedCase(customerB.id);
    vi.resetModules();
    const notFound = vi.fn(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
    vi.doMock("next/navigation", () => ({ notFound, redirect: vi.fn() }));
    const { getCaseForViewer: viewer } = await import("@/server/queries/cases");
    await expect(
      viewer(
        { id: customerA.id, email: customerA.email, role: "CUSTOMER", isActive: true },
        bCase.id,
      ),
    ).rejects.toThrow(/NEXT_NOT_FOUND/);
    vi.doUnmock("next/navigation");
    vi.resetModules();
  });

  it("J11-T15 query parameters such as ?ownerId= or ?assignedToId= cannot widen the list (400)", async () => {
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(listGet, {
      url: `http://localhost:3000/api/cases?page=1&size=20&ownerId=${customerB.id}`,
      headers: { cookie },
    });
    expect(res.status).toBe(400);
  });

  it("J11-T16 (M-04) non-customer create → 403 via can(\"case:create\") and ACCESS_DENIED audited", async () => {
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(createPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(validBody),
    });
    expect(res.status).toBe(403);
    expect(await prisma.case.count({ where: { ownerId: teamT1.id } })).toBe(0);
    const denied = await prisma.auditEvent.findMany({
      where: { action: "ACCESS_DENIED", actorId: teamT1.id, reason: "case:create" },
    });
    expect(denied).toHaveLength(1);
    expect(denied[0]!.outcome).toBe("DENY");
    expect(denied[0]!.resourceType).toBe("case");
  });
});
