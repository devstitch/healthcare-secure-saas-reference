import { AppointmentListQuery, CreateAppointment } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as appointments from "@/server/services/appointments.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PATIENT", "FRONT_DESK", "CLINICIAN"],
    query: AppointmentListQuery,
    rateLimit: "default",
    route: "/api/appointments",
  },
  async ({ user, query, requestId, request }) =>
    json(
      200,
      await appointments.listAppointments(user!, query, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);

export const POST = withApi(
  {
    auth: ["PATIENT", "FRONT_DESK"],
    body: CreateAppointment,
    rateLimit: "default",
    route: "/api/appointments",
  },
  async ({ user, body, requestId, request }) =>
    json(
      201,
      await appointments.createAppointment(user!, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
