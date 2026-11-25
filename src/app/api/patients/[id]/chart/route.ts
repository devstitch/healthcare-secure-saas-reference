import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as chart from "@/server/services/chart.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    rateLimit: "default",
    route: "/api/patients/[id]/chart",
  },
  async ({ user, params, requestId, request }) =>
    json(
      200,
      await chart.getChart(user!, params.id, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
