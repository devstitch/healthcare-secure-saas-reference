import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

export const GET = withApi(
  { auth: ["ADMIN"], rateLimit: "default", route: "/api/admin/users" },
  async ({ user, requestId, request }) =>
    json(200, {
      items: await adminService.listUsers(user!, { requestId, ip: clientIp(request) }),
    }),
);
