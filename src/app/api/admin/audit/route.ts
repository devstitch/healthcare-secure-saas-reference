import { AuditQuery } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

export const GET = withApi(
  { auth: ["ADMIN"], query: AuditQuery, rateLimit: "default", route: "/api/admin/audit" },
  async ({ user, query, requestId, request }) =>
    json(200, await adminService.listAudit(user!, query, { requestId, ip: clientIp(request) })),
);
