import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as careTeam from "@/server/services/care-team.service";

export const runtime = "nodejs";

export const DELETE = withApi(
  {
    auth: ["ADMIN"],
    params: IdParam,
    stepUp: true,
    rateLimit: "default",
    route: "/api/admin/care-team/[id]",
  },
  async ({ user, params, requestId, request }) =>
    json(
      200,
      await careTeam.removeCareTeam(user!, params.id, { requestId, ip: clientIp(request) }),
    ),
);
