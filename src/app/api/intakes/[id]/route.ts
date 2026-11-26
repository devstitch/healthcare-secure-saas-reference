import { IdParam, UpdateIntake } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as intakes from "@/server/services/intakes.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: true,
    params: IdParam,
    rateLimit: "default",
    route: "/api/intakes/[id]",
  },
  async ({ user, params, requestId, request }) =>
    json(200, await intakes.getIntake(user!, params.id, { requestId, ip: clientIp(request) })),
);

export const PATCH = withApi(
  {
    auth: ["PATIENT"],
    params: IdParam,
    body: UpdateIntake,
    rateLimit: "default",
    route: "/api/intakes/[id]",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      200,
      await intakes.updateIntake(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
