import "server-only";

import { notFound } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import * as docs from "@/server/services/clinical-documents.service";
import * as patients from "@/server/services/patients.service";

/**
 * Front-desk patient page — demographics DTO + intake status only (HC-05)
 * + ID/insurance documents (H22). Never loads intake clinical content.
 */
export async function getDeskPatientPage(user: SessionUser, patientId: string, requestId: string) {
  if (user.role !== "FRONT_DESK") notFound();
  try {
    const patient = await patients.getPatient(user, patientId, { requestId });
    const intake = await prisma.intakeForm.findFirst({
      where: {
        patientId,
        status: { in: ["SUBMITTED", "REVIEWED"] },
      },
      select: { status: true },
      orderBy: { versionNo: "desc" },
    });
    const intakeStatus = intake ? ("received" as const) : ("not_started" as const);
    const documents = await docs.listClinicalDocuments(user, patientId, { requestId });
    return { patient, intakeStatus, documents };
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
