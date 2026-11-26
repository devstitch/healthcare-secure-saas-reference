import { AppointmentTransition, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["PATIENT", "FRONT_DESK", "CLINICIAN"],
    params: IdParam,
    body: AppointmentTransition,
    rateLimit: "default",
    route: "/api/appointments/[id]/transitions",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await appointments.transitionAppointment(user!, params.id, body.action, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
