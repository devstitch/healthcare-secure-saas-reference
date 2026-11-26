import { EmergencyReview, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as emergency from "@/server/services/emergency.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["PRIVACY_OFFICER"],
    params: IdParam,
    body: EmergencyReview,
    rateLimit: "default",
    route: "/api/privacy/emergency-access/[id]/review",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await emergency.reviewEmergency(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
