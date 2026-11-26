import "server-only";

import { notFound } from "next/navigation";
import type { SessionUser } from "@/server/http/with-api";
import * as chart from "@/server/services/chart.service";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";

export async function getChartForViewer(
  user: SessionUser,
  patientId: string,
  requestId: string,
) {
  try {
    return await chart.getChart(user, patientId, { requestId });
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof ForbiddenError) notFound();
    throw err;
  }
}
