import { IdParam, LegalHoldBody } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as legalHold from "@/server/services/legal-hold.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["ADMIN", "PRIVACY_OFFICER"],
    params: IdParam,
    body: LegalHoldBody,
    stepUp: true,
    rateLimit: "default",
    route: "/api/admin/patients/[id]/legal-hold",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await legalHold.setLegalHold(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
