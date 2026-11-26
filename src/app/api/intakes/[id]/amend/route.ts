import { AmendIntake, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as intakes from "@/server/services/intakes.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    body: AmendIntake,
    rateLimit: "default",
    route: "/api/intakes/[id]/amend",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      201,
      await intakes.amendIntake(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
