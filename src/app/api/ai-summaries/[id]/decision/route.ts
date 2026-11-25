import { AiSummaryDecision, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as ai from "@/server/services/ai-summary.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    body: AiSummaryDecision,
    rateLimit: "default",
    route: "/api/ai-summaries/[id]/decision",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await ai.decideAiSummary(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
