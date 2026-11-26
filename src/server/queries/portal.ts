import "server-only";

import { notFound } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";
import * as docs from "@/server/services/clinical-documents.service";
import * as patients from "@/server/services/patients.service";

export type PortalOverview = {
  patient: Awaited<ReturnType<typeof patients.getMyPatient>>;
  upcoming: Array<{
    id: string;
    scheduledAt: string;
    status: string;
    visitType?: string;
    durationMin?: number;
    clinicianId: string;
    version: number;
    intakeStatus: string | null;
    allowedActions: string[];
  }>;
  documentsCount: number;
};

function appointmentActions(status: string): string[] {
  if (status === "REQUESTED" || status === "SCHEDULED") return ["cancel"];
  return [];
}

/** Patient portal home — own appointments + intake status + document count (H18). */
export async function getPortalOverviewForPage(
  user: SessionUser,
  requestId: string,
): Promise<PortalOverview> {
  if (user.role !== "PATIENT") notFound();
  try {
    const patient = await patients.getMyPatient(user, { requestId });
    const now = new Date().toISOString();
    const list = await appointments.listAppointments(
      user,
      { page: 1, size: 20, from: now },
      { requestId },
    );

    const intakes = await prisma.intakeForm.findMany({
      where: { patientId: patient.id },
      select: { appointmentId: true, status: true, versionNo: true },
      orderBy: { versionNo: "desc" },
    });
    const intakeByAppt = new Map<string, string>();
    for (const row of intakes) {
      if (!intakeByAppt.has(row.appointmentId)) {
        intakeByAppt.set(row.appointmentId, row.status);
      }
    }

    const documents = await docs.listClinicalDocuments(user, patient.id, { requestId });

    return {
      patient,
      upcoming: list.items.map((item) => ({
        id: item.id,
        scheduledAt: item.scheduledAt,
        status: item.status,
        visitType: "visitType" in item ? item.visitType : undefined,
        durationMin: "durationMin" in item ? item.durationMin : undefined,
        clinicianId: item.clinicianId,
        version: item.version,
        intakeStatus: intakeByAppt.get(item.id) ?? null,
        allowedActions: appointmentActions(item.status),
      })),
      documentsCount: documents.length,
    };
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
