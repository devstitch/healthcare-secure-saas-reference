/**
 * ADR-011: admin patient lookup by exact legal name + MRN (POST /api/admin/patients/lookup).
 */
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as createPatient } from "@/app/api/patients/route";
import { POST as adminLookup } from "@/app/api/admin/patients/lookup/route";
import { resetRateLimits } from "@/server/http/rate-limit";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const NAME = "ADR011 Lookup Patient";

describe("ADR-011 admin patient lookup", () => {
  let admin: { id: string; email: string };
  let fd: { id: string; email: string };
  let clinician: { id: string; email: string };
  let patientId = "";
  let mrn = "";

  async function lookup(cookie: string, body: unknown) {
    return callRoute(adminLookup, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  beforeAll(async () => {
    execFileSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: process.env.DATABASE_MIGRATOR_URL },
        encoding: "utf8",
      },
    );
    await prisma.$connect();
    admin = (await ensureUser(prisma, { email: "ad-adr011@example.test", role: "ADMIN" })).user;
    fd = (await ensureUser(prisma, { email: "fd-adr011@example.test", role: "FRONT_DESK" })).user;
    clinician = (await ensureUser(prisma, { email: "cl-adr011@example.test", role: "CLINICIAN" }))
      .user;

    resetRateLimits();
    const { cookie } = await loginAs(fd.email);
    const res = await callRoute(createPatient, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        legalName: NAME,
        dateOfBirth: "1990-04-05",
        phone: "+15555552011",
        email: "pt-adr011@example.test",
      }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; mrn: string };
    patientId = body.id;
    mrn = body.mrn;
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(() => {
    resetRateLimits();
  });

  it("ADR011-T1 exact name (any case) + MRN → 200 with the admin ref only", async () => {
    const { cookie } = await loginAs(admin.email);
    const res = await lookup(cookie, { legalName: NAME.toUpperCase(), mrn });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["id", "legalHold", "legalName", "mrn"]);
    expect(body.id).toBe(patientId);
    expect(body.legalHold).toBe(false);
  });

  it("ADR011-T2 wrong name, partial name or unknown MRN → 404 (no hint, no partial match)", async () => {
    const { cookie } = await loginAs(admin.email);
    for (const body of [
      { legalName: "Someone Else", mrn },
      { legalName: "ADR011", mrn },
      { legalName: NAME, mrn: "MRN-TEST-999999" },
    ]) {
      const res = await lookup(cookie, body);
      expect(res.status, JSON.stringify(body)).toBe(404);
      const text = await res.text();
      expect(text).not.toContain(NAME);
      expect(text).not.toContain(patientId);
    }
  });

  it("ADR011-T3 non-admin roles → 403", async () => {
    for (const email of [fd.email, clinician.email]) {
      const { cookie } = await loginAs(email);
      const res = await lookup(cookie, { legalName: NAME, mrn });
      expect(res.status, email).toBe(403);
    }
  });

  it("ADR011-T4 strict body: unknown key or missing name → 400", async () => {
    const { cookie } = await loginAs(admin.email);
    expect((await lookup(cookie, { legalName: NAME, mrn, dob: "1990-04-05" })).status).toBe(400);
    expect((await lookup(cookie, { mrn })).status).toBe(400);
  });

  it("ADR011-T5 hit is audited: PATIENT_SEARCHED (HMAC, never the term) + PHI_LISTED", async () => {
    const { cookie } = await loginAs(admin.email);
    const res = await lookup(cookie, { legalName: NAME, mrn });
    expect(res.status).toBe(200);
    const requestId = res.headers.get("x-request-id")!;
    const rows = await prisma.auditEvent.findMany({ where: { requestId } });
    const searched = rows.find((r) => r.action === "PATIENT_SEARCHED");
    expect(searched?.actorId).toBe(admin.id);
    expect(searched?.reason).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(rows)).not.toContain(NAME);
    const listed = rows.filter((r) => r.action === "PHI_LISTED");
    expect(listed).toHaveLength(1);
    expect(listed[0]!.patientId).toBe(patientId);
  });

  it("ADR011-T6 miss is audited as PATIENT_SEARCHED with resultCount:0 and no PHI_LISTED", async () => {
    const { cookie } = await loginAs(admin.email);
    const res = await lookup(cookie, { legalName: "Someone Else", mrn });
    expect(res.status).toBe(404);
    const rows = await prisma.auditEvent.findMany({
      where: { requestId: res.headers.get("x-request-id")! },
    });
    const searched = rows.find((r) => r.action === "PATIENT_SEARCHED");
    expect(searched?.fieldNames).toContain("resultCount:0");
    expect(rows.some((r) => r.action === "PHI_LISTED")).toBe(false);
  });
});
