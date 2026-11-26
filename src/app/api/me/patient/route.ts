import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PATIENT"],
    rateLimit: "default",
    route: "/api/me/patient",
  },
  async ({ user, requestId, request }) =>
    json(200, await patients.getMyPatient(user!, { requestId, ip: clientIp(request) })),
);
