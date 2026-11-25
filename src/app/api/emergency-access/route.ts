import { EmergencyAccessRequest } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as emergency from "@/server/services/emergency.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    body: EmergencyAccessRequest,
    rateLimit: "default",
    route: "/api/emergency-access",
  },
  async ({ user, body, requestId, request }) =>
    json(
      201,
      await emergency.requestEmergencyAccess(user!, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
