import { AssignCareTeam, CareTeamQuery } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as careTeam from "@/server/services/care-team.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["ADMIN"],
    query: CareTeamQuery,
    rateLimit: "default",
    route: "/api/admin/care-team",
  },
  async ({ user, query, requestId, request }) =>
    json(
      200,
      await careTeam.listCareTeam(user!, query.patientId, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);

export const POST = withApi(
  {
    auth: ["ADMIN"],
    body: AssignCareTeam,
    stepUp: true,
    rateLimit: "default",
    route: "/api/admin/care-team",
  },
  async ({ user, body, requestId, request }) =>
    json(201, await careTeam.assignCareTeam(user!, body, { requestId, ip: clientIp(request) })),
);
