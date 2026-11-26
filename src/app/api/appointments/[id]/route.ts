import { IdParam, UpdateAppointment } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";

export const runtime = "nodejs";

export const PATCH = withApi(
  {
    auth: ["FRONT_DESK"],
    params: IdParam,
    body: UpdateAppointment,
    rateLimit: "default",
    route: "/api/appointments/[id]",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await appointments.updateAppointment(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
