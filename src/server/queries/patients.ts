import "server-only";

import { notFound } from "next/navigation";
import type { SessionUser } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";
import { NotFoundError, ForbiddenError } from "@/server/http/errors";

export async function getPatientForPage(user: SessionUser, patientId: string, requestId: string) {
  try {
    return await patients.getPatient(user, patientId, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}

export async function getMyPatientForPage(user: SessionUser, requestId: string) {
  try {
    return await patients.getMyPatient(user, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
