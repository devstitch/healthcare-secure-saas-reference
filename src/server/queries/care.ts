import "server-only";

import { notFound } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";

/** Clinician care-team patient list page (H23). */
export async function getCarePatientsForPage(user: SessionUser, requestId: string) {
  if (user.role !== "CLINICIAN") notFound();
  try {
    return await patients.listMyCarePatients(user, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
