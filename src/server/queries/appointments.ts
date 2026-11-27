import "server-only";

import { notFound } from "next/navigation";
import type { SessionUser } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { AppointmentListQueryInput } from "@/shared/schemas";

export async function listAppointmentsForPage(
  user: SessionUser,
  query: AppointmentListQueryInput,
  requestId: string,
) {
  try {
    return await appointments.listAppointments(user, query, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}

export async function getAppointmentForPage(
  user: SessionUser,
  appointmentId: string,
  requestId: string,
) {
  try {
    return await appointments.getAppointment(user, appointmentId, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}

export function appointmentAllowedActions(status: string): string[] {
  if (status === "REQUESTED" || status === "SCHEDULED") return ["cancel"];
  return [];
}
