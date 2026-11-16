import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as revealPost } from "@/app/api/cases/[id]/reveal/route";
import { POST as breakGlassPost } from "@/app/api/admin/break-glass/route";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { encrypt } from "@/server/crypto";
import { createTestLogger } from "@/server/logging";
import { resetRateLimits } from "@/server/http/rate-limit";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const NID = "AB-1234-4417";

describe("J13 reveal & break-glass", () => {
  let customerA: { id: string; email: string };
  let customerB: { id: string; email: string };
  let teamT1: { id: string; email: string };
  let teamT2: { id: string; email: string };
  let adminX: { id: string; email: string };

  beforeAll(async () => {
    await prisma.$connect();
    customerA = (await ensureUser(prisma, { email: "a@j13.example.test", role: "CUSTOMER" })).user;
    customerB = (await ensureUser(prisma, { email: "b@j13.example.test", role: "CUSTOMER" })).user;
    teamT1 = (await ensureUser(prisma, { email: "t1@j13.example.test", role: "TEAM" })).user;
    teamT2 = (await ensureUser(prisma, { email: "t2@j13.example.test", role: "TEAM" })).user;
    adminX = (await ensureUser(prisma, { email: "admin@j13.example.test", role: "ADMIN" })).user;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetRateLimits();
    await prisma.auditEvent.deleteMany();
    await prisma.document.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.breakGlassGrant.deleteMany();
    await prisma.session.deleteMany();
    await prisma.case.deleteMany();
  });

  async function makeCase(ownerId: string, assignedToId?: string | null) {
    const id = crypto.randomUUID();
    return prisma.case.create({
      data: {
        id,
        ownerId,
        assignedToId: assignedToId ?? null,
        fullName: "Reveal Person",
        dateOfBirth: new Date("1990-01-01"),
        phone: "+15550001111",
        address: { line1: "1 St", city: "Town", country: "US" },
        nationalIdEnc: encrypt(NID, id),
        nationalIdLast4: "4417",
        reason: "test",
        status: "IN_REVIEW",
      },
    });
  }

  it("J13-T1 reveal without reason → 400 (AC-22)", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId" }),
    });
    expect(res.status).toBe(400);
  });

  it("J13-T2 assigned TEAM with reason → value + FIELD_REVEALED with reason (AC-22)", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).value).toBe(NID);
    const evt = await prisma.auditEvent.findFirst({ where: { action: "FIELD_REVEALED" } });
    expect(evt?.reason).toContain("Need to verify identity");
    expect(evt?.reason).not.toContain(NID);
  });

  it("J13-T3 unassigned TEAM → 404; other customer → 404", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const t2 = await loginAs(teamT2.email);
    const a = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie: t2.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(a.status).toBe(404);
    const b = await loginAs(customerB.email);
    const other = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie: b.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(other.status).toBe(404);
  });

  it("J13-T4 customer owner → last-4 only", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Confirming my own id" }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).value).toBe("4417");
  });

  it("J13-T5 ADMIN without grant → 403 for reveal and download (AC-08)", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const doc = await prisma.document.create({
      data: {
        caseId: c.id,
        uploaderId: customerA.id,
        storageKey: `cases/${c.id}/${crypto.randomUUID()}`,
        mimeType: "application/pdf",
        sizeBytes: 10,
        sha256: "c".repeat(64),
        originalNameSanitised: "x.pdf",
        scanStatus: "CLEAN",
      },
    });
    const { cookie } = await loginAs(adminX.email);
    const reveal = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(reveal.status).toBe(403);
    const dl = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie },
      params: { id: doc.id },
    });
    expect(dl.status).toBe(403);
  });

  it("J13-T6 ADMIN with grant → allowed; both audited", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(adminX.email);
    const bg = await callRoute(breakGlassPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        caseId: c.id,
        reason: "Incident response requires full access now",
      }),
    });
    expect(bg.status).toBe(201);
    const reveal = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(reveal.status).toBe(200);
    expect((await reveal.json()).value).toBe(NID);
    expect(await prisma.auditEvent.count({ where: { action: "BREAK_GLASS_STARTED" } })).toBe(1);
    expect(await prisma.auditEvent.count({ where: { action: "FIELD_REVEALED" } })).toBe(1);
  });

  it("J13-T7 grant expires after 15 min → 403 again; BREAK_GLASS_ENDED written once", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(adminX.email);
    await callRoute(breakGlassPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        caseId: c.id,
        reason: "Incident response requires full access now",
      }),
    });
    await prisma.breakGlassGrant.updateMany({
      where: { caseId: c.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const reveal = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(reveal.status).toBe(403);
    // Trigger end-expired via activeFor path used in authorize
    const { activeFor, endExpiredOnce } = await import("@/server/repos/break-glass.repo");
    await endExpiredOnce(c.id, adminX.id, "test-req");
    await endExpiredOnce(c.id, adminX.id, "test-req-2");
    expect(await prisma.auditEvent.count({ where: { action: "BREAK_GLASS_ENDED" } })).toBe(1);
    void activeFor;
  });

  it("J13-T8 second grant while active → 409", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(adminX.email);
    const body = {
      caseId: c.id,
      reason: "Incident response requires full access now",
    };
    expect(
      (
        await callRoute(breakGlassPost, {
          method: "POST",
          headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
          body: JSON.stringify(body),
        })
      ).status,
    ).toBe(201);
    const second = await callRoute(breakGlassPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(second.status).toBe(409);
  });

  it("J13-T9 audit write throws → 500 and the value is NOT in the response (fail closed)", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    const audit = await import("@/server/audit/audit");
    const spy = vi.spyOn(audit, "write").mockRejectedValueOnce(new Error("audit boom"));
    const res = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain(NID);
    spy.mockRestore();
  });

  it("J13-T10 revealed value never in logs (canary)", async () => {
    const { lines, restore } = createTestLogger();
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(JSON.stringify(lines)).not.toContain(NID);
    restore();
  });

  it("J13-T11 11th reveal in an hour → 429", async () => {
    const c = await makeCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    for (let i = 0; i < 10; i++) {
      const res = await callRoute(revealPost, {
        method: "POST",
        url: `http://localhost:3000/api/cases/${c.id}/reveal`,
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: c.id },
        body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
      });
      expect(res.status).toBe(200);
    }
    const limited = await callRoute(revealPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/reveal`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
    });
    expect(limited.status).toBe(429);
  });
});
