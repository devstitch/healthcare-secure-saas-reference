import { IdParam, RevealInsurance } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["FRONT_DESK"],
    params: IdParam,
    body: RevealInsurance,
    rateLimit: "default",
    route: "/api/patients/[id]/reveal-insurance",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await patients.revealInsurance(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
