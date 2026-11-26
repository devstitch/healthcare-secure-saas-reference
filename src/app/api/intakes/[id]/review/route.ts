import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as intakes from "@/server/services/intakes.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    rateLimit: "default",
    route: "/api/intakes/[id]/review",
  },
  async ({ user, params, requestId, request }) =>
    json(
      200,
      await intakes.reviewIntake(user!, params.id, { requestId, ip: clientIp(request) }),
    ),
);
