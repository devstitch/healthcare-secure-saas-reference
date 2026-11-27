import "server-only";

import { notFound } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import * as docs from "@/server/services/clinical-documents.service";
import * as patients from "@/server/services/patients.service";
import * as privacy from "@/server/services/privacy.service";

/** Patient documents list page (H20). */
export async function getPortalDocumentsForPage(user: SessionUser, requestId: string) {
  if (user.role !== "PATIENT") notFound();
  try {
    const patient = await patients.getMyPatient(user, { requestId });
    const documents = await docs.listClinicalDocuments(user, patient.id, { requestId });
    return { patient, documents };
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}

/** Own access report page (H20 / HF-6). */
export async function getMyAccessReportForPage(user: SessionUser, requestId: string) {
  if (user.role !== "PATIENT") notFound();
  try {
    return await privacy.myAccessReport(user, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
