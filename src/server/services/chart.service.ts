import "server-only";

import { auditRead, withAuditedPhiRead } from "@/server/audit/phi-read";
import { decrypt, decryptJson } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import { toClinicianPatientView } from "@/server/dto/healthcare/patient-views";
import { toClinicianDocumentView } from "@/server/dto/healthcare/document-views";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadAuthorizedPatient } from "@/server/policy/authorize-patient";
import { CLINICIAN_CHART_KEYS } from "@/lib/chart-keys";

export { CLINICIAN_CHART_KEYS };

export async function getChart(
  user: SessionUser,
  patientId: string,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role === "ADMIN" || user.role === "PRIVACY_OFFICER") {
    throw new ForbiddenError();
  }
  if (user.role !== "CLINICIAN") throw new NotFoundError();

  const { access } = await loadAuthorizedPatient(
    user,
    "patient:read:clinical",
    patientId,
    opts,
  );

  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw new NotFoundError();

  const [appointments, intakes, documents, notes, emergencyGrant] = await Promise.all([
    prisma.appointment.findMany({
      where: { patientId },
      orderBy: { scheduledAt: "desc" },
    }),
    prisma.intakeForm.findMany({
      where: { patientId },
      orderBy: [{ versionNo: "desc" }],
    }),
    prisma.clinicalDocument.findMany({ where: { patientId } }),
    prisma.clinicalNote.findMany({
      where: { patientId },
      orderBy: { createdAt: "desc" },
    }),
    access.emergencyActive
      ? prisma.emergencyAccessGrant.findFirst({
          where: {
            userId: user.id,
            patientId,
            expiresAt: { gt: new Date() },
          },
          orderBy: { expiresAt: "desc" },
          select: { expiresAt: true, reason: true },
        })
      : Promise.resolve(null),
  ]);

  return withAuditedPhiRead(
    () =>
      auditRead(
        user,
        patientId,
        ["demographics", "appointments", "intake", "documents", "notes"],
        {
          requestId: opts.requestId,
          ip: opts.ip,
          emergency: access.emergencyActive,
          resourceType: "chart",
          resourceId: patientId,
        },
      ),
    async () => ({
      patient: toClinicianPatientView(patient),
      appointments: appointments.map((a) => ({
        id: a.id,
        scheduledAt: a.scheduledAt.toISOString(),
        status: a.status,
        visitType: a.visitType,
        clinicianId: a.clinicianId,
      })),
      intakes: intakes.map((i) => ({
        id: i.id,
        versionNo: i.versionNo,
        status: i.status,
        supersedesId: i.supersedesId,
        submittedAt: i.submittedAt?.toISOString() ?? null,
        clinical: decryptJson(i.clinicalEnc, i.id),
      })),
      documents: documents.map((d) => toClinicianDocumentView(d)),
      notes: notes.map((n) => ({
        id: n.id,
        authorId: n.authorId,
        amendsId: n.amendsId,
        body: decrypt(n.bodyEnc, n.id),
        createdAt: n.createdAt.toISOString(),
      })),
      // false | { expiresAt, reason } — same chart key; H27 banner countdown (HC-09).
      emergency: emergencyGrant
        ? {
            expiresAt: emergencyGrant.expiresAt.toISOString(),
            reason: emergencyGrant.reason,
          }
        : false,
    }),
  );
}
