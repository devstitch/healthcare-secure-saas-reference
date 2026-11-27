import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as ai from "@/server/services/ai-summary.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    rateLimit: "aiSummary",
    route: "/api/intakes/[id]/ai-summary",
  },
  async ({ user, params, requestId, request }) =>
    json(
      201,
      await ai.requestAiSummary(user!, params.id, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
