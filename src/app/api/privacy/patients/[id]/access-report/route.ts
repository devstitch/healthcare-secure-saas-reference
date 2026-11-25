import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as privacy from "@/server/services/privacy.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PRIVACY_OFFICER"],
    params: IdParam,
    rateLimit: "default",
    route: "/api/privacy/patients/[id]/access-report",
  },
  async ({ user, params, requestId, request }) =>
    json(
      200,
      await privacy.patientAccessReport(user!, params.id, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
