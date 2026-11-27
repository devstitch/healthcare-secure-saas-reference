import "server-only";

import { notFound } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";
import * as intakes from "@/server/services/intakes.service";

export type IntakePageData = {
  appointment: Awaited<ReturnType<typeof appointments.getAppointment>>;
  intake: Awaited<ReturnType<typeof intakes.getIntake>> | null;
  versions: intakes.IntakeVersionSummary[];
};

/** Patient intake page bootstrap — own appointment only (H19). */
export async function getIntakePageForAppointment(
  user: SessionUser,
  appointmentId: string,
  requestId: string,
): Promise<IntakePageData> {
  if (user.role !== "PATIENT") notFound();
  try {
    const appointment = await appointments.getAppointment(user, appointmentId, { requestId });
    const intake = await intakes.ensureIntakeForAppointment(user, appointmentId, {
      requestId,
    });
    const versions = await intakes.listIntakeVersionsForAppointment(user, appointmentId);
    return { appointment, intake, versions };
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
