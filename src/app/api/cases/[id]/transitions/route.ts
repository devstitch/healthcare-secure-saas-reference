import { IdParam, Transition } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as transitionsService from "@/server/services/transitions.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: true,
    params: IdParam,
    body: Transition,
    rateLimit: "default",
    route: "/api/cases/[id]/transitions",
  },
  async ({ user, params, body, requestId, request }) => {
    const out = await transitionsService.transitionCase(user!, params.id, body, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, out);
  },
);
