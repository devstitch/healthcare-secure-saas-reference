/**
 * Named tests for J21–J29 healthcare API phases.
 */
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as createPatient } from "@/app/api/patients/route";
import { POST as searchPatients } from "@/app/api/patients/search/route";
import { GET as getPatient, PATCH as patchPatient } from "@/app/api/patients/[id]/route";
import { POST as revealInsurance } from "@/app/api/patients/[id]/reveal-insurance/route";
import { GET as getChart } from "@/app/api/patients/[id]/chart/route";
import { POST as postCareTeam } from "@/app/api/admin/care-team/route";
import { DELETE as deleteCareTeam } from "@/app/api/admin/care-team/[id]/route";
import { GET as listAppointments, POST as createAppointment } from "@/app/api/appointments/route";
import { PATCH as patchAppointment } from "@/app/api/appointments/[id]/route";
import { POST as transitionAppointment } from "@/app/api/appointments/[id]/transitions/route";
import { POST as createIntake } from "@/app/api/intakes/route";
import { GET as getIntake, PATCH as patchIntake } from "@/app/api/intakes/[id]/route";
import { POST as submitIntake } from "@/app/api/intakes/[id]/submit/route";
import { POST as amendIntake } from "@/app/api/intakes/[id]/amend/route";
import { POST as postNotes } from "@/app/api/patients/[id]/notes/route";
import { POST as amendNote } from "@/app/api/notes/[id]/amend/route";
import { POST as emergencyAccess } from "@/app/api/emergency-access/route";
import { GET as meAccessReport } from "@/app/api/me/access-report/route";
import { GET as privacyAudit } from "@/app/api/privacy/audit/route";
import { POST as aiSummary } from "@/app/api/intakes/[id]/ai-summary/route";
import { POST as stepUpPost } from "@/app/api/auth/step-up/route";
import { POST as enrollPost } from "@/app/api/auth/mfa/enroll/route";
import { POST as verifyPost } from "@/app/api/auth/mfa/verify/route";
import * as OTPAuth from "otpauth";
import { decrypt } from "@/server/crypto";
import { contentHashOf } from "@/server/services/intakes.service";
import { sendAppointmentReminder } from "@/server/services/appointments.service";
import { clearSentEmails, getSentEmails } from "@/server/vendors/email-adapter";
import { clearLastAiPayload, getLastAiPayload } from "@/server/vendors/ai-mock";
import { runHealthcareRetention } from "../../scripts/retention";
import { CLINICIAN_CHART_KEYS } from "@/server/services/chart.service";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";
import { resetRateLimits } from "@/server/http/rate-limit";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const PW = "CorrectHorseBattery!";

async function stepUp(cookie: string, userId: string) {
  // Ensure MFA enrolled + step-up for admin routes
  const enroll = await callRoute(enrollPost, {
    method: "POST",
    headers: { cookie, origin: ORIGIN },
  });
  if (enroll.status === 200) {
    const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = decrypt(row.mfaSecretEnc!, userId);
    const code = new OTPAuth.TOTP({
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    }).generate();
    await callRoute(verifyPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    await callRoute(stepUpPost, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ password: PW, code }),
    });
  } else {
    // already enrolled
    const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (row.mfaSecretEnc) {
      const secret = decrypt(row.mfaSecretEnc, userId);
      const code = new OTPAuth.TOTP({
        algorithm: "SHA1",
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(secret),
      }).generate();
      await callRoute(stepUpPost, {
        method: "POST",
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({ password: PW, code }),
      });
    }
  }
}

describe("J21–J29 healthcare APIs", () => {
  let fd: { id: string; email: string };
  // A second front-desk user: login rotates sessions (J8-T10), so two logins as the SAME user would
  // revoke the first session and turn the "concurrent edit" tests into a 401 (J21-T5, J23-T5).
  let fd2: { id: string; email: string };
  let cl1: { id: string; email: string };
  let cl2: { id: string; email: string };
  let admin: { id: string; email: string };
  let po: { id: string; email: string };
  let ptAUser: { id: string; email: string };
  let ptBUser: { id: string; email: string };
  let ptAId = "";
  let ptBId = "";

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
    fd = (await ensureUser(prisma, { email: "fd-j21@example.test", role: "FRONT_DESK" })).user;
    fd2 = (await ensureUser(prisma, { email: "fd2-j21@example.test", role: "FRONT_DESK" })).user;
    cl1 = (await ensureUser(prisma, { email: "cl1-j21@example.test", role: "CLINICIAN" })).user;
    cl2 = (await ensureUser(prisma, { email: "cl2-j21@example.test", role: "CLINICIAN" })).user;
    admin = (await ensureUser(prisma, { email: "ad-j21@example.test", role: "ADMIN" })).user;
    po = (await ensureUser(prisma, { email: "po-j21@example.test", role: "PRIVACY_OFFICER" })).user;
    ptAUser = (await ensureUser(prisma, { email: "pta-j21@example.test", role: "PATIENT" })).user;
    ptBUser = (await ensureUser(prisma, { email: "ptb-j21@example.test", role: "PATIENT" })).user;
    // Re-runnable on a persistent test DB: Patient.userId is unique, and J21-T1/T4 link fresh
    // patients to these accounts. Release links left by earlier runs (no rows or audit deleted).
    await prisma.patient.updateMany({
      where: { userId: { in: [ptAUser.id, ptBUser.id] } },
      data: { userId: null },
    });
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // The login limiter is in-memory and shared by every file in the (single-fork) run; without a
  // reset per test this file's results depended on how many logins earlier files made (FH review).
  beforeEach(() => {
    resetRateLimits();
  });

  it("J21-T1 FD registers patient; MRN server-generated; insurance ciphertext", async () => {
    resetRateLimits();
    const { cookie } = await loginAs(fd.email);
    const res = await callRoute(createPatient, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        legalName: "J21 Patient A",
        dateOfBirth: "1991-02-03",
        phone: "+15555551001",
        email: "pta-j21@example.test",
        insuranceMemberId: "INS-SECRET-9911",
        linkUserId: ptAUser.id,
      }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; mrn: string; insuranceMemberIdLast4: string };
    ptAId = body.id;
    expect(body.mrn).toMatch(/^MRN-TEST-\d{6}$/);
    expect(body.insuranceMemberIdLast4).toBe("9911");
    const row = await prisma.patient.findUniqueOrThrow({ where: { id: ptAId } });
    expect(row.insuranceMemberIdEnc).toMatch(/^v\d+:/);
    expect(row.insuranceMemberIdEnc).not.toContain("INS-SECRET");
  });

  it("J21-T2 (HC-29) weak search → 400; HMAC in audit", async () => {
    const { cookie } = await loginAs(fd.email);
    const bad = await callRoute(searchPatients, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ name: "OnlyName" }),
    });
    expect(bad.status).toBe(400);

    const ok = await callRoute(searchPatients, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ name: "J21 Patient A", dob: "1991-02-03" }),
    });
    expect(ok.status).toBe(200);
    const results = (await ok.json()) as Array<Record<string, unknown>>;
    expect(results[0]).toHaveProperty("id");
    expect(results[0]).not.toHaveProperty("phone");
    const searched = await prisma.auditEvent.findFirst({
      where: { action: "PATIENT_SEARCHED" },
      orderBy: { at: "desc" },
    });
    expect(searched?.reason).toMatch(/^[a-f0-9]{64}$/);
  });

  it("J21-T4 (HC-03) PT-A cannot GET PT-B → 404", async () => {
    const { cookie: fdCookie } = await loginAs(fd.email);
    const created = await callRoute(createPatient, {
      method: "POST",
      headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        legalName: "J21 Patient B",
        dateOfBirth: "1992-04-05",
        linkUserId: ptBUser.id,
      }),
    });
    const b = (await created.json()) as { id: string };
    ptBId = b.id;

    const { cookie } = await loginAs(ptAUser.email);
    const res = await callRoute(getPatient, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      params: { id: ptBId },
    });
    expect(res.status).toBe(404);
  });

  it("J21-T5 (HC-16) optimistic lock → one 409", async () => {
    const s1 = await loginAs(fd.email);
    const s2 = await loginAs(fd2.email);
    const current = await prisma.patient.findUniqueOrThrow({ where: { id: ptAId } });
    const body = JSON.stringify({ version: current.version, phone: "+15555551999" });
    const [r1, r2] = await Promise.all([
      callRoute(patchPatient, {
        method: "PATCH",
        headers: { cookie: s1.cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: ptAId },
        body,
      }),
      callRoute(patchPatient, {
        method: "PATCH",
        headers: { cookie: s2.cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: ptAId },
        body,
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it("J21-T6 PATIENT PATCH legalName → 400", async () => {
    const { cookie } = await loginAs(ptAUser.email);
    const current = await prisma.patient.findUniqueOrThrow({ where: { id: ptAId } });
    const res = await callRoute(patchPatient, {
      method: "PATCH",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: ptAId },
      body: JSON.stringify({ version: current.version, legalName: "Hacker" }),
    });
    expect(res.status).toBe(400);
  });

  it("J21-T7 reveal insurance reason + role gate", async () => {
    const { cookie: fdCookie } = await loginAs(fd.email);
    const bad = await callRoute(revealInsurance, {
      method: "POST",
      headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: ptAId },
      body: JSON.stringify({ reason: "short" }),
    });
    expect(bad.status).toBe(400);

    const ok = await callRoute(revealInsurance, {
      method: "POST",
      headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: ptAId },
      body: JSON.stringify({ reason: "Verify coverage for todays visit desk" }),
    });
    expect(ok.status).toBe(200);
    const revealed = (await ok.json()) as { insuranceMemberId: string };
    expect(revealed.insuranceMemberId).toBe("INS-SECRET-9911");

    const { cookie: clCookie } = await loginAs(cl1.email);
    const denied = await callRoute(revealInsurance, {
      method: "POST",
      headers: { cookie: clCookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: ptAId },
      body: JSON.stringify({ reason: "Clinician should not reveal insurance ids" }),
    });
    expect(denied.status).toBe(403);
  });

  it("J21-T8 PHI_VIEWED on GET; ADMIN gets ref DTO only", async () => {
    const { cookie: fdCookie } = await loginAs(fd.email);
    const before = await prisma.auditEvent.count({ where: { action: "PHI_VIEWED", patientId: ptAId } });
    const res = await callRoute(getPatient, {
      method: "GET",
      headers: { cookie: fdCookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(res.status).toBe(200);
    const after = await prisma.auditEvent.count({ where: { action: "PHI_VIEWED", patientId: ptAId } });
    expect(after).toBeGreaterThan(before);

    const { cookie: adCookie } = await loginAs(admin.email);
    const adminRes = await callRoute(getPatient, {
      method: "GET",
      headers: { cookie: adCookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(adminRes.status).toBe(200);
    const adminBody = (await adminRes.json()) as Record<string, unknown>;
    // Admin ref: name + MRN + the legal-hold flag admins set (ADR-011) — no DOB/contact/clinical.
    expect(Object.keys(adminBody).sort()).toEqual(["id", "legalHold", "legalName", "mrn"].sort());
  });

  it("J22-T1/T2/T4/T5 care-team assign/remove + step-up", async () => {
    const { cookie } = await loginAs(admin.email);
    const noStep = await callRoute(postCareTeam, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptAId,
        staffUserId: cl1.id,
        relation: "TREATING",
      }),
    });
    expect(noStep.status).toBe(403);

    await stepUp(cookie, admin.id);
    const assign = await callRoute(postCareTeam, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptAId,
        staffUserId: cl1.id,
        relation: "TREATING",
      }),
    });
    expect(assign.status).toBe(201);
    const assignment = (await assign.json()) as { id: string };

    const { cookie: clCookie } = await loginAs(cl1.email);
    const chartOk = await callRoute(getChart, {
      method: "GET",
      headers: { cookie: clCookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(chartOk.status).toBe(200);

    await stepUp(cookie, admin.id);
    const removed = await callRoute(deleteCareTeam, {
      method: "DELETE",
      headers: { cookie, origin: ORIGIN },
      params: { id: assignment.id },
    });
    expect(removed.status).toBe(200);

    const chartDenied = await callRoute(getChart, {
      method: "GET",
      headers: { cookie: clCookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(chartDenied.status).toBe(404);

    // re-assign for later tests
    await stepUp(cookie, admin.id);
    await callRoute(postCareTeam, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptAId,
        staffUserId: cl1.id,
        relation: "TREATING",
      }),
    });

    const { cookie: cl2Cookie } = await loginAs(cl2.email);
    const forbidden = await callRoute(postCareTeam, {
      method: "POST",
      headers: { cookie: cl2Cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptAId,
        staffUserId: cl2.id,
        relation: "TREATING",
      }),
    });
    expect(forbidden.status).toBe(403);
  });

  it("J22-T3 assign FRONT_DESK → 400", async () => {
    const { cookie } = await loginAs(admin.email);
    await stepUp(cookie, admin.id);
    const res = await callRoute(postCareTeam, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptAId,
        staffUserId: fd.id,
        relation: "TREATING",
      }),
    });
    expect([400, 409]).toContain(res.status);
  });

  it("J23-T1 PT-A cannot cancel PT-B appointment", async () => {
    const { cookie: fdCookie } = await loginAs(fd.email);
    const created = await callRoute(createAppointment, {
      method: "POST",
      headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptBId,
        clinicianId: cl1.id,
        scheduledAt: new Date().toISOString(),
        visitType: "NEW",
      }),
    });
    expect(created.status).toBe(201);
    const appt = (await created.json()) as { id: string };
    const { cookie } = await loginAs(ptAUser.email);
    const res = await callRoute(transitionAppointment, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: appt.id },
      body: JSON.stringify({ action: "CANCEL" }),
    });
    expect(res.status).toBe(404);
  });

  it("J23-T3 FRONT_DESK list has no clinical fields", async () => {
    const { cookie } = await loginAs(fd.email);
    const res = await callRoute(listAppointments, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      url: "http://localhost/api/appointments?page=1&size=20",
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: Array<Record<string, unknown>> };
    for (const item of body.items) {
      expect(item).not.toHaveProperty("clinical");
      expect(item).not.toHaveProperty("notes");
    }
  });

  it("J23-T4 reminder payload has no PHI", async () => {
    clearSentEmails();
    const appt = await prisma.appointment.findFirst({ where: { patientId: ptAId } });
    if (!appt) {
      await prisma.appointment.create({
        data: {
          patientId: ptAId,
          clinicianId: cl1.id,
          scheduledAt: new Date(),
          durationMin: 30,
          visitType: "FOLLOW_UP",
          status: "SCHEDULED",
        },
      });
    }
    const row = await prisma.appointment.findFirstOrThrow({ where: { patientId: ptAId } });
    await sendAppointmentReminder(row.id);
    const payloads = getSentEmails();
    expect(payloads.length).toBeGreaterThan(0);
    const blob = JSON.stringify(payloads);
    expect(blob).not.toContain("J21 Patient");
    expect(blob).not.toContain("FOLLOW_UP");
    expect(blob.toLowerCase()).not.toContain("canary");
  });

  it("J23-T5 dual reschedule → one 409", async () => {
    const { cookie: fdCookie } = await loginAs(fd.email);
    const created = await callRoute(createAppointment, {
      method: "POST",
      headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: ptAId,
        clinicianId: cl1.id,
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        visitType: "FOLLOW_UP",
      }),
    });
    const appt = (await created.json()) as { id: string; version: number };
    const body = JSON.stringify({
      version: appt.version,
      scheduledAt: new Date(Date.now() + 172800000).toISOString(),
    });
    const s1 = await loginAs(fd.email);
    const s2 = await loginAs(fd2.email);
    const [r1, r2] = await Promise.all([
      callRoute(patchAppointment, {
        method: "PATCH",
        headers: { cookie: s1.cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: appt.id },
        body,
      }),
      callRoute(patchAppointment, {
        method: "PATCH",
        headers: { cookie: s2.cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: appt.id },
        body,
      }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
  });

  it("J23-T6 (HC-12) list audits PHI_LISTED per patient", async () => {
    const { cookie } = await loginAs(fd.email);
    const day = new Date().toISOString().slice(0, 10);
    // ensure appointments that day for ptA
    await prisma.appointment.create({
      data: {
        patientId: ptAId,
        clinicianId: cl1.id,
        scheduledAt: new Date(`${day}T15:00:00.000Z`),
        durationMin: 30,
        visitType: "FOLLOW_UP",
        status: "SCHEDULED",
      },
    });
    const before = await prisma.auditEvent.count({ where: { action: "PHI_LISTED" } });
    const res = await callRoute(listAppointments, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      url: `http://localhost/api/appointments?date=${day}&page=1&size=50`,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: Array<{ patient: { id: string } }> };
    const uniquePatients = new Set(body.items.map((i) => i.patient.id));
    const after = await prisma.auditEvent.count({ where: { action: "PHI_LISTED" } });
    expect(after - before).toBe(uniquePatients.size);
  });

  it("J24-T1/T2/T3 intake create submit amend immutable", async () => {
    const appt = await prisma.appointment.create({
      data: {
        patientId: ptAId,
        clinicianId: cl1.id,
        scheduledAt: new Date(Date.now() + 3_600_000),
        durationMin: 30,
        visitType: "FOLLOW_UP",
        status: "SCHEDULED",
      },
    });
    const clinical = {
      reasonForVisit: "Headache",
      symptoms: ["pain"],
      medications: [{ name: "ibuprofen", dose: "200mg", frequency: "prn" }],
      allergies: [],
      history: "none",
    };
    const { cookie } = await loginAs(ptAUser.email);
    const created = await callRoute(createIntake, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ appointmentId: appt.id, clinical }),
    });
    expect(created.status).toBe(201);
    const intake = (await created.json()) as { id: string };

    const submitted = await callRoute(submitIntake, {
      method: "POST",
      headers: { cookie, origin: ORIGIN },
      params: { id: intake.id },
    });
    expect(submitted.status).toBe(200);
    const subBody = (await submitted.json()) as { contentHash: string };
    expect(subBody.contentHash).toBe(contentHashOf(clinical));

    const patchAfter = await callRoute(patchIntake, {
      method: "PATCH",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: intake.id },
      body: JSON.stringify({ clinical: { ...clinical, history: "changed" } }),
    });
    expect(patchAfter.status).toBe(409);

    const { cookie: clCookie } = await loginAs(cl1.email);
    const amended = await callRoute(amendIntake, {
      method: "POST",
      headers: { cookie: clCookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: intake.id },
      body: JSON.stringify({
        reason: "Clarified history after visit discussion",
        clinical: { ...clinical, history: "migraines" },
      }),
    });
    expect(amended.status).toBe(201);
    const v2 = (await amended.json()) as { id: string; versionNo: number; supersedesId: string };
    expect(v2.versionNo).toBe(2);
    expect(v2.supersedesId).toBe(intake.id);
    const v1 = await prisma.intakeForm.findUniqueOrThrow({ where: { id: intake.id } });
    expect(v1.contentHash).toBe(subBody.contentHash);
  });

  it("J24-T4 (HC-05) FRONT_DESK intake status only", async () => {
    const intake = await prisma.intakeForm.findFirst({ where: { patientId: ptAId } });
    expect(intake).toBeTruthy();
    const { cookie } = await loginAs(fd.email);
    const res = await callRoute(getIntake, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      params: { id: intake!.id },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).not.toHaveProperty("clinical");
    expect(Object.keys(body).sort()).toEqual(["id", "status", "submittedAt"].sort());
  });

  it("J24-T5 CL-2 GET PT-A intake → 404", async () => {
    const intake = await prisma.intakeForm.findFirst({ where: { patientId: ptAId } });
    const { cookie } = await loginAs(cl2.email);
    const res = await callRoute(getIntake, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      params: { id: intake!.id },
    });
    expect(res.status).toBe(404);
  });

  it("J24-T6 clinical_enc version prefix, no canary plaintext", async () => {
    const intake = await prisma.intakeForm.findFirstOrThrow({ where: { patientId: ptAId } });
    expect(intake.clinicalEnc.startsWith("v")).toBe(true);
    expect(intake.clinicalEnc).not.toContain("Headache");
  });

  it("J26-T1/T2/T3/T6 chart access + DTO keys", async () => {
    const { cookie: cl2Cookie } = await loginAs(cl2.email);
    const denied = await callRoute(getChart, {
      method: "GET",
      headers: { cookie: cl2Cookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(denied.status).toBe(404);

    const { cookie: clCookie } = await loginAs(cl1.email);
    const ok = await callRoute(getChart, {
      method: "GET",
      headers: { cookie: clCookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(ok.status).toBe(200);
    const chart = (await ok.json()) as Record<string, unknown>;
    expect(Object.keys(chart).sort()).toEqual([...CLINICIAN_CHART_KEYS].sort());

    const { cookie: adCookie } = await loginAs(admin.email);
    const adminDenied = await callRoute(getChart, {
      method: "GET",
      headers: { cookie: adCookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect([403, 404]).toContain(adminDenied.status);
  });

  it("J26-T4/T5 notes append-only amend", async () => {
    const { cookie } = await loginAs(cl1.email);
    const created = await callRoute(postNotes, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: ptAId },
      body: JSON.stringify({ body: "Initial clinical note for visit." }),
    });
    expect(created.status).toBe(201);
    const note = (await created.json()) as { id: string };
    const amended = await callRoute(amendNote, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: note.id },
      body: JSON.stringify({
        reason: "Corrected assessment wording after review",
        body: "Amended clinical note text.",
      }),
    });
    expect(amended.status).toBe(201);
    const v2 = (await amended.json()) as { amendsId: string };
    expect(v2.amendsId).toBe(note.id);
    const original = await prisma.clinicalNote.findUniqueOrThrow({ where: { id: note.id } });
    expect(original.amendsId).toBeNull();
  });

  it("J27-T1/T3 emergency access", async () => {
    const { cookie } = await loginAs(cl2.email);
    const noReason = await callRoute(emergencyAccess, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ mrn: "MRN-TEST-000001", reason: "too-short" }),
    });
    expect(noReason.status).toBe(400);

    const pt = await prisma.patient.findUniqueOrThrow({ where: { id: ptAId } });
    const wrong = await callRoute(emergencyAccess, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        mrn: "MRN-TEST-999999",
        reason: "Emergency evaluation for acute presentation now",
      }),
    });
    expect(wrong.status).toBe(404);

    // cl1 is on team → 409
    const { cookie: cl1Cookie } = await loginAs(cl1.email);
    const onTeam = await callRoute(emergencyAccess, {
      method: "POST",
      headers: { cookie: cl1Cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        mrn: pt.mrn,
        reason: "Emergency evaluation for acute presentation now",
      }),
    });
    expect(onTeam.status).toBe(409);

    const ok = await callRoute(emergencyAccess, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        mrn: pt.mrn,
        reason: "Emergency evaluation for acute presentation now",
      }),
    });
    expect(ok.status).toBe(201);
    const chart = await callRoute(getChart, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      params: { id: ptAId },
    });
    expect(chart.status).toBe(200);
  });

  it("J27-T5 (HC-26) patient access report shape", async () => {
    const { cookie } = await loginAs(ptAUser.email);
    const res = await callRoute(meAccessReport, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
    });
    expect(res.status).toBe(200);
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(
        ["action", "actorDisplayName", "actorRole", "at"].sort(),
      );
      expect(row).not.toHaveProperty("patientId");
      expect(row).not.toHaveProperty("resourceId");
    }
  });

  it("J27-T7 audit explorer has no clinical fields", async () => {
    const { cookie } = await loginAs(po.email);
    const res = await callRoute(privacyAudit, {
      method: "GET",
      headers: { cookie, origin: ORIGIN },
      url: "http://localhost/api/privacy/audit?page=1&size=20",
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: Array<Record<string, unknown>> };
    const blob = JSON.stringify(body);
    expect(blob).not.toContain("Headache");
    expect(blob).not.toContain("INS-SECRET");
  });

  it("J28-T1 (HC-17) AI flag off → 503 + BLOCKED", async () => {
    clearLastAiPayload();
    const prev = process.env.VENDOR_AI_ENABLED;
    process.env.VENDOR_AI_ENABLED = "false";
    const { resetEnvCache } = await import("@/server/config/env");
    resetEnvCache();
    try {
      const intake = await prisma.intakeForm.findFirst({
        where: { patientId: ptAId, status: { in: ["SUBMITTED", "REVIEWED"] } },
      });
      expect(intake).toBeTruthy();
      const { cookie } = await loginAs(cl1.email);
      const res = await callRoute(aiSummary, {
        method: "POST",
        headers: { cookie, origin: ORIGIN },
        params: { id: intake!.id },
      });
      expect(res.status).toBe(503);
      expect(getLastAiPayload()).toBeNull();
      const blocked = await prisma.vendorDisclosure.findFirst({
        where: { intakeId: intake!.id, status: "BLOCKED" },
        orderBy: { createdAt: "desc" },
      });
      expect(blocked).toBeTruthy();
    } finally {
      process.env.VENDOR_AI_ENABLED = prev;
      resetEnvCache();
    }
  });

  it("J29-T1/T3/T4 retention dry-run + hold + batch gate", async () => {
    const old = await prisma.patient.create({
      data: {
        mrn: `MRN-TEST-OLD-${randomUUID().slice(0, 8)}`,
        legalName: "Old Patient",
        dateOfBirth: new Date("1980-01-01"),
        createdAt: new Date("2000-01-01"),
      },
    });
    const held = await prisma.patient.create({
      data: {
        mrn: `MRN-TEST-HOLD-${randomUUID().slice(0, 8)}`,
        legalName: "Held Patient",
        dateOfBirth: new Date("1980-01-01"),
        createdAt: new Date("2000-01-01"),
        legalHold: true,
        legalHoldReason: "investigation hold reason",
      },
    });

    const dry = await runHealthcareRetention({
      prisma,
      execute: false,
      onlyPatientIds: [old.id, held.id],
      now: new Date(),
    });
    expect(dry.dryRun).toBe(true);
    expect(dry.deleted).toEqual([]);
    expect(await prisma.patient.findUnique({ where: { id: old.id } })).toBeTruthy();

    const noBatch = await runHealthcareRetention({
      prisma,
      execute: true,
      onlyPatientIds: [old.id],
    });
    expect(noBatch.refused).toBe("approved_batch_id_required");

    const withHold = await runHealthcareRetention({
      prisma,
      execute: true,
      batchId: "BATCH-TEST-1",
      onlyPatientIds: [old.id, held.id],
    });
    expect(withHold.skippedHold).toContain(held.id);
    expect(withHold.deleted).toContain(old.id);
    expect(await prisma.patient.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.deletionRecord.findFirst({ where: { patientId: old.id } })).toBeTruthy();
    expect(await prisma.auditEvent.count({ where: { action: "RECORD_RETENTION_DELETED" } })).toBeGreaterThan(
      0,
    );
  });
});
