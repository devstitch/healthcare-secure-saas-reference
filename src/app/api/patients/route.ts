import { CreatePatient } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["FRONT_DESK"],
    body: CreatePatient,
    rateLimit: "default",
    route: "/api/patients",
  },
  async ({ user, body, requestId, request }) =>
    json(201, await patients.createPatient(user!, body, { requestId, ip: clientIp(request) })),
);
