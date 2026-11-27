/**
 * Asad decisions D-08 (privacy-officer review deadline) and D-11 (no free-text reason in audit).
 */
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as createPatient } from "@/app/api/patients/route";
import { POST as emergencyAccess } from "@/app/api/emergency-access/route";
import {
  EMERGENCY_REVIEW_DEADLINE_MS,
  EMERGENCY_REVIEW_OVERDUE_RULE,
  flagOverdueEmergencyReviews,
} from "@/server/audit/emergency-review-overdue";
import { resetRateLimits } from "@/server/http/rate-limit";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const HOUR = 60 * 60 * 1000;

describe("D-08 / D-11 emergency access decisions", () => {
  let clinician: { id: string; email: string };
  let patientId = "";
  let mrn = "";

  /** A grant that has already expired, so it never collides with the one-active-grant rule. */
  async function grantStartedAgo(ms: number, reviewStatus = "PENDING") {
    const createdAt = new Date(Date.now() - ms);
    return prisma.emergencyAccessGrant.create({
      data: {
        userId: clinician.id,
        patientId,
        reason: "synthetic emergency reason for review deadline test",
        createdAt,
        expiresAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
        reviewStatus,
      },
    });
  }

  async function overdueAlertsFor(grantId: string) {
    return prisma.alertEvent.count({
      where: { rule: EMERGENCY_REVIEW_OVERDUE_RULE, detail: `grantId=${grantId}` },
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
    const fd = (await ensureUser(prisma, { email: "fd-d08@example.test", role: "FRONT_DESK" }))
      .user;
    clinician = (await ensureUser(prisma, { email: "cl-d08@example.test", role: "CLINICIAN" }))
      .user;

    resetRateLimits();
    const { cookie } = await loginAs(fd.email);
    const res = await callRoute(createPatient, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        legalName: "D08 Decision Patient",
        dateOfBirth: "1985-06-07",
        phone: "+15555552081",
        email: "pt-d08@example.test",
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

  it("D08-T1 a grant still PENDING past 72 h raises exactly one overdue alert, however often the job runs", async () => {
    expect(EMERGENCY_REVIEW_DEADLINE_MS).toBe(72 * HOUR);
    const grant = await grantStartedAgo(73 * HOUR);
    await flagOverdueEmergencyReviews();
    await flagOverdueEmergencyReviews();
    expect(await overdueAlertsFor(grant.id)).toBe(1);
    const alert = await prisma.alertEvent.findFirstOrThrow({
      where: { rule: EMERGENCY_REVIEW_OVERDUE_RULE, detail: `grantId=${grant.id}` },
    });
    expect(alert.actorId).toBe(clinician.id);
    expect(alert.detail).not.toContain("synthetic emergency reason");
  });

  it("D08-T2 a PENDING grant inside the 72 h window raises no alert", async () => {
    const grant = await grantStartedAgo(71 * HOUR);
    await flagOverdueEmergencyReviews();
    expect(await overdueAlertsFor(grant.id)).toBe(0);
  });

  it("D08-T3 a grant already reviewed raises no alert, even past 72 h", async () => {
    const grant = await grantStartedAgo(100 * HOUR, "APPROPRIATE");
    await flagOverdueEmergencyReviews();
    expect(await overdueAlertsFor(grant.id)).toBe(0);
  });

  it("D11-T1 the emergency reason is kept on the grant, never copied into any audit row", async () => {
    const canary = `D11-CANARY-${Date.now()}`;
    const reason = `${canary} patient unconscious in ED, chart needed`;
    const { cookie } = await loginAs(clinician.email);
    const res = await callRoute(emergencyAccess, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ mrn, reason }),
    });
    expect(res.status, await res.clone().text()).toBe(201);

    const grant = await prisma.emergencyAccessGrant.findFirstOrThrow({
      where: { userId: clinician.id, patientId, reason },
    });
    expect(grant.reason).toBe(reason);

    const started = await prisma.auditEvent.findFirstOrThrow({
      where: { action: "EMERGENCY_ACCESS_STARTED", resourceId: grant.id },
    });
    expect(started.reason).toBeNull();
    const leaked = await prisma.auditEvent.count({ where: { reason: { contains: canary } } });
    expect(leaked).toBe(0);
  });
});
