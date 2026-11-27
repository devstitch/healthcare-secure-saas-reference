import { IdParam, UpdateUser } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

export const PATCH = withApi(
  {
    auth: ["ADMIN"],
    params: IdParam,
    body: UpdateUser,
    rateLimit: "default",
    stepUp: true,
    route: "/api/admin/users/[id]",
  },
  async ({ user, params, body, requestId, request }) => {
    const out = await adminService.updateUser(user!, params.id, body, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, out);
  },
);
