import "server-only";

import { notFound } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";
import type { AppointmentListQueryInput } from "@/shared/schemas";

export type DeskClinicianOption = {
  id: string;
  displayName: string;
};

/** Front-desk schedule bootstrap — appointments + clinician picker options (H22). */
export async function getDeskSchedulePage(
  user: SessionUser,
  query: AppointmentListQueryInput,
  requestId: string,
) {
  if (user.role !== "FRONT_DESK") notFound();
  try {
    const [list, clinicians] = await Promise.all([
      appointments.listAppointments(user, query, { requestId }),
      prisma.user.findMany({
        where: { role: "CLINICIAN" },
        select: { id: true, displayName: true },
        orderBy: { displayName: "asc" },
      }),
    ]);
    return {
      list,
      clinicians: clinicians as DeskClinicianOption[],
    };
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
