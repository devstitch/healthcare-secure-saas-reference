import { Assign, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["ADMIN"],
    params: IdParam,
    body: Assign,
    rateLimit: "default",
    route: "/api/admin/cases/[id]/assign",
  },
  async ({ user, params, body, requestId, request }) => {
    const out = await adminService.assignCase(user!, params.id, body.assigneeId, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, out);
  },
);
