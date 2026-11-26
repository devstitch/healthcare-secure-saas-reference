import { PatientSearch } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["FRONT_DESK", "CLINICIAN", "PRIVACY_OFFICER"],
    body: PatientSearch,
    rateLimit: "default",
    route: "/api/patients/search",
  },
  async ({ user, body, requestId, request }) =>
    json(200, await patients.searchPatients(user!, body, { requestId, ip: clientIp(request) })),
);
