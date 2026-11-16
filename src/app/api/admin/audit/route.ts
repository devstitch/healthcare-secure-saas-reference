import { z } from "zod";
import { Pagination } from "@/shared/schemas";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

const AuditQuery = Pagination.extend({
  action: z.string().optional(),
  actorId: z.string().uuid().optional(),
  resourceId: z.string().optional(),
  outcome: z.enum(["ALLOW", "DENY"]).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
}).strict();

export const GET = withApi(
  { auth: ["ADMIN"], query: AuditQuery, rateLimit: "default", route: "/api/admin/audit" },
  async ({ query }) => json(200, await adminService.listAudit(query)),
);
