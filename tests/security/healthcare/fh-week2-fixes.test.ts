import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { POST as createPatient } from "@/app/api/patients/route";
import { GET as getPatient } from "@/app/api/patients/[id]/route";
import { GET as listDocuments } from "@/app/api/patients/[id]/documents/route";
import { GET as emergencyQueue } from "@/app/api/privacy/emergency-access/route";
import { POST as aiSummary } from "@/app/api/intakes/[id]/ai-summary/route";
import * as phiRead from "@/server/audit/phi-read";
import * as crypto from "@/server/crypto";
import { encryptJson } from "@/server/crypto";
import { verifyDocumentIntegrity } from "@/server/services/clinical-documents.service";
import { putObject } from "@/server/storage/s3";
import { callRoute } from "../../helpers/call-route";
import {
  ORIGIN,
  deniedFor,
  loginAs,
  makeAppointment,
  makeClinicalDocument,
  makePatient,
  setupSecurityFixtures,
} from "../helpers/fixtures";

/**
 * Week 2 review fixes (J16–J30 review FH-03..FH-06, safeguards audit W2-05/W2-06/W2-10).
 * FH-01 is covered by the re-pointed AC suite; FH-02 by J14-T18.
 */
const fx = setupSecurityFixtures();

describe("FH-03 privacy-officer emergency queue is an audited PHI list", () => {
  /** Grant on a fresh patient, so no other test's clinician gains emergency access to A or B. */
  async function pendingGrant() {
    const patient = await makePatient(fx.prisma, { legalName: `Emergency Queue ${Date.now()}` });
    const grant = await fx.prisma.emergencyAccessGrant.create({
      data: {
        userId: fx.users.teamT2.id,
        patientId: patient.id,
        reason: "Unconscious patient in ED, care team unreachable",
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    return Object.assign(grant, { patient });
  }

  it("FH-03-T1 the queue writes PHI_LISTED (demographics) for every listed patient", async () => {
    const grant = await pendingGrant();
    const { cookie } = await loginAs(fx.users.privacyOfficer.email);
    const res = await callRoute(emergencyQueue, { headers: { cookie } });
    expect(res.status).toBe(200);
    const rows = (await res.json()) as Array<{ id: string; patient: { id: string } }>;
    expect(rows.map((r) => r.id)).toContain(grant.id);
    const requestId = res.headers.get("x-request-id")!;
    const listed = await fx.prisma.auditEvent.findMany({
      where: { action: "PHI_LISTED", actorId: fx.users.privacyOfficer.id, requestId },
    });
    const listedPatients = new Set(listed.map((e) => e.patientId));
    for (const r of rows) expect(listedPatients.has(r.patient.id)).toBe(true);
    expect(listed.every((e) => e.sections.includes("demographics"))).toBe(true);
  });

  it("FH-03-T2 audit failure → 500 and no name or MRN in the response (fail closed)", async () => {
    const { patient } = await pendingGrant();
    const spy = vi.spyOn(phiRead, "auditList").mockRejectedValueOnce(new Error("audit down"));
    try {
      const { cookie } = await loginAs(fx.users.privacyOfficer.email);
      const res = await callRoute(emergencyQueue, { headers: { cookie } });
      expect(res.status).toBe(500);
      const text = await res.text();
      expect(text).not.toContain(patient.legalName);
      expect(text).not.toContain(patient.mrn);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("FH-04 patient and front desk can list documents", () => {
  it("FH-04-T1 patient lists own: sees own uploads and shared documents, not unshared clinical ones", async () => {
    const p = fx.patients.patientA;
    const own = await makeClinicalDocument(fx.prisma, p.id, fx.users.customerA.id, { category: "ID_CARD" });
    const shared = await makeClinicalDocument(fx.prisma, p.id, fx.users.teamT1.id, { sharedWithPatient: true });
    const hidden = await makeClinicalDocument(fx.prisma, p.id, fx.users.teamT1.id);
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(listDocuments, {
      url: `http://localhost:3000/api/patients/${p.id}/documents`,
      headers: { cookie },
      params: { id: p.id },
    });
    expect(res.status).toBe(200);
    const ids = ((await res.json()) as Array<{ id: string }>).map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining([own.id, shared.id]));
    expect(ids).not.toContain(hidden.id);
  });

  it("FH-04-T2 front desk lists: only ID and insurance cards", async () => {
    const p = fx.patients.patientA;
    const idCard = await makeClinicalDocument(fx.prisma, p.id, fx.users.frontDesk.id, { category: "ID_CARD" });
    const lab = await makeClinicalDocument(fx.prisma, p.id, fx.users.teamT1.id, { category: "LAB_RESULT" });
    const { cookie } = await loginAs(fx.users.frontDesk.email);
    const res = await callRoute(listDocuments, {
      url: `http://localhost:3000/api/patients/${p.id}/documents`,
      headers: { cookie },
      params: { id: p.id },
    });
    expect(res.status).toBe(200);
    const docs = (await res.json()) as Array<{ id: string; category: string }>;
    expect(docs.map((d) => d.id)).toContain(idCard.id);
    expect(docs.map((d) => d.id)).not.toContain(lab.id);
    for (const d of docs) expect(["ID_CARD", "INSURANCE_CARD"]).toContain(d.category);
  });
});

describe("FH-05 every denial is audited exactly once (HC-01, R5)", () => {
  it("FH-05-T1 role-gate 403 (patient registers a patient) writes ACCESS_DENIED", async () => {
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(createPatient, {
      method: "POST",
      url: "http://localhost:3000/api/patients",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ legalName: "Not Allowed", dateOfBirth: "1990-01-01" }),
    });
    expect(res.status).toBe(403);
    const rows = await fx.prisma.auditEvent.findMany({
      where: { action: "ACCESS_DENIED", requestId: res.headers.get("x-request-id")! },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.actorId).toBe(fx.users.customerA.id);
  });

  it("FH-05-T2 invisible-patient 404 writes ACCESS_DENIED with the patient id", async () => {
    const a = fx.patients.patientA;
    const { cookie } = await loginAs(fx.users.teamT2.email);
    const res = await callRoute(getPatient, {
      url: `http://localhost:3000/api/patients/${a.id}`,
      headers: { cookie },
      params: { id: a.id },
    });
    expect(res.status).toBe(404);
    const rows = await fx.prisma.auditEvent.findMany({
      where: { action: "ACCESS_DENIED", requestId: res.headers.get("x-request-id")! },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.resourceId).toBe(a.id);
    expect(rows[0]!.patientId).toBe(a.id);
  });

  it("FH-05-T3 an explicitly audited denial is not written twice", async () => {
    const a = fx.patients.patientA;
    // Front desk may see the patient but not the clinical chart → loadAuthorizedPatient audits it.
    const { cookie } = await loginAs(fx.users.frontDesk.email);
    const res = await callRoute(listDocuments, {
      url: `http://localhost:3000/api/patients/${a.id}/documents`,
      headers: { cookie },
      params: { id: a.id },
    });
    expect(res.status).toBe(200); // FH-04: allowed now; use a denied action instead
    const { GET: getChart } = await import("@/app/api/patients/[id]/chart/route");
    const denied = await callRoute(getChart, {
      url: `http://localhost:3000/api/patients/${a.id}/chart`,
      headers: { cookie },
      params: { id: a.id },
    });
    expect(denied.status).toBe(403);
    const rows = await fx.prisma.auditEvent.findMany({
      where: { action: "ACCESS_DENIED", requestId: denied.headers.get("x-request-id")! },
    });
    expect(rows).toHaveLength(1);
    expect((await deniedFor(fx.prisma, fx.users.frontDesk.id, a.id)).length).toBeGreaterThanOrEqual(1);
  });
});

describe("FH-06 AI vendor gate runs before any decryption (HC-17)", () => {
  it("FH-06-T1 vendor disabled → 503 + VENDOR_DISCLOSURE_BLOCKED, intake never decrypted", async () => {
    const p = fx.patients.patientA; // T1 is on A's care team
    const appt = await makeAppointment(fx.prisma, p.id, fx.users.teamT1.id, "CHECKED_IN");
    const intakeId = globalThis.crypto.randomUUID();
    const clinical = { reasonForVisit: "Chest pain", symptoms: [], medications: [], allergies: [], history: "" };
    await fx.prisma.intakeForm.create({
      data: {
        id: intakeId,
        patientId: p.id,
        appointmentId: appt.id,
        versionNo: 1,
        status: "SUBMITTED",
        clinicalEnc: encryptJson(clinical, intakeId),
        contentHash: createHash("sha256").update(JSON.stringify(clinical)).digest("hex"),
        submittedAt: new Date(),
      },
    });
    const decryptSpy = vi.spyOn(crypto, "decryptJson");
    try {
      const { cookie } = await loginAs(fx.users.teamT1.email);
      const res = await callRoute(aiSummary, {
        method: "POST",
        url: `http://localhost:3000/api/intakes/${intakeId}/ai-summary`,
        headers: { cookie, origin: ORIGIN },
        params: { id: intakeId },
      });
      expect(res.status).toBe(503);
      expect(decryptSpy).not.toHaveBeenCalled();
      const blocked = await fx.prisma.auditEvent.findMany({
        where: { action: "VENDOR_DISCLOSURE_BLOCKED", patientId: p.id, requestId: res.headers.get("x-request-id")! },
      });
      expect(blocked).toHaveLength(1);
      expect(blocked[0]!.fieldNames).toEqual([]); // nothing was built or sent
    } finally {
      decryptSpy.mockRestore();
    }
  });
});

describe("W2-10 document integrity job records every failure", () => {
  it("W2-10-T1 altered object and missing object → DOCUMENT_INTEGRITY_FAILED + alert; intact object passes", async () => {
    const p = await makePatient(fx.prisma);
    const good = await makeClinicalDocument(fx.prisma, p.id, fx.users.frontDesk.id);
    const goodBytes = Buffer.from("%PDF-1.4 integrity good");
    await putObject(good.storageKey, goodBytes, "application/pdf");
    await fx.prisma.clinicalDocument.update({
      where: { id: good.id },
      data: { sha256: createHash("sha256").update(goodBytes).digest("hex") },
    });
    const altered = await makeClinicalDocument(fx.prisma, p.id, fx.users.frontDesk.id);
    await putObject(altered.storageKey, Buffer.from("%PDF-1.4 tampered"), "application/pdf"); // sha256 stays "aaa…"
    const missing = await makeClinicalDocument(fx.prisma, p.id, fx.users.frontDesk.id); // no object stored

    const results = await verifyDocumentIntegrity();
    const byId = new Map(results.map((r) => [r.id, r]));
    expect(byId.get(good.id)).toEqual({ id: good.id, ok: true });
    expect(byId.get(altered.id)).toMatchObject({ ok: false, reason: "hash_mismatch" });
    expect(byId.get(missing.id)).toMatchObject({ ok: false, reason: "object_unreadable" });

    for (const [doc, reason] of [[altered, "hash_mismatch"], [missing, "object_unreadable"]] as const) {
      const audit = await fx.prisma.auditEvent.findFirst({
        where: { action: "DOCUMENT_INTEGRITY_FAILED", resourceId: doc.id },
      });
      expect(audit?.reason).toBe(reason);
      expect(audit?.patientId).toBe(p.id);
      const alert = await fx.prisma.alertEvent.findFirst({
        where: { rule: "DOCUMENT_INTEGRITY_FAILED", detail: { contains: doc.id } },
      });
      expect(alert).toBeTruthy();
    }
    expect(
      await fx.prisma.auditEvent.findFirst({ where: { action: "DOCUMENT_INTEGRITY_FAILED", resourceId: good.id } }),
    ).toBeNull();
  }, 30_000);
});

describe("FH-15 patient address is a strict object (R2)", () => {
  it("FH-15-T1 unknown keys or missing parts → 400 and nothing stored; a valid address is accepted", async () => {
    const { PATCH: patchPatient } = await import("@/app/api/patients/[id]/route");
    const p = await makePatient(fx.prisma);
    const { cookie } = await loginAs(fx.users.frontDesk.email);
    const patch = async (address: unknown) => {
      const version = (await fx.prisma.patient.findUniqueOrThrow({ where: { id: p.id } })).version;
      return callRoute(patchPatient, {
        method: "PATCH",
        url: `http://localhost:3000/api/patients/${p.id}`,
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: p.id },
        body: JSON.stringify({ version, address }),
      });
    };
    expect((await patch({ line1: "1 Main St", city: "Springfield", country: "US", notes: "free text" })).status).toBe(400);
    expect((await patch({ line1: "1 Main St", country: "US" })).status).toBe(400);
    expect((await patch({ line1: "1 Main St", city: "Springfield", country: "usa" })).status).toBe(400);
    expect((await fx.prisma.patient.findUniqueOrThrow({ where: { id: p.id } })).address).toBeNull();
    expect((await patch({ line1: "1 Main St", city: "Springfield", country: "US" })).status).toBe(200);
  });
});

describe("FH-18 one active emergency grant per user and patient (DB-enforced)", () => {
  it("FH-18-T1 two simultaneous requests → one 201, one 409, one grant; overlapping insert rejected by the DB", async () => {
    const { POST: emergencyStart } = await import("@/app/api/emergency-access/route");
    const p = await makePatient(fx.prisma);
    const { cookie } = await loginAs(fx.users.teamT2.email);
    const start = () =>
      callRoute(emergencyStart, {
        method: "POST",
        url: "http://localhost:3000/api/emergency-access",
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({ mrn: p.mrn, reason: "Unconscious patient in ED, team unreachable" }),
      });
    const statuses = (await Promise.all([start(), start()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    const grants = await fx.prisma.emergencyAccessGrant.findMany({ where: { userId: fx.users.teamT2.id, patientId: p.id } });
    expect(grants).toHaveLength(1);

    // The database itself refuses an overlapping second grant, whatever the service does.
    await expect(
      fx.prisma.emergencyAccessGrant.create({
        data: { userId: fx.users.teamT2.id, patientId: p.id, reason: "direct insert bypassing the service", expiresAt: new Date(Date.now() + 600_000) },
      }),
    ).rejects.toThrow(/EmergencyAccessGrant_one_active_per_user_patient/);

    // Never leave a live grant behind for other tests.
    await fx.prisma.emergencyAccessGrant.updateMany({ where: { patientId: p.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  });
});
