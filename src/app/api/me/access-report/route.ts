import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as privacy from "@/server/services/privacy.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PATIENT"],
    rateLimit: "default",
    route: "/api/me/access-report",
  },
  async ({ user, requestId, request }) =>
    json(200, await privacy.myAccessReport(user!, { requestId, ip: clientIp(request) })),
);
