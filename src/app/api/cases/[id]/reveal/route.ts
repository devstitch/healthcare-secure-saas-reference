import { IdParam, Reveal } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as revealService from "@/server/services/reveal.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: true,
    params: IdParam,
    body: Reveal,
    rateLimit: "reveal",
    route: "/api/cases/[id]/reveal",
  },
  async ({ user, params, body, requestId, request }) => {
    const out = await revealService.revealField(user!, params.id, body, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, out);
  },
);
