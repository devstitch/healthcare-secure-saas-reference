import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

export const GET = withApi(
  { auth: ["ADMIN"], rateLimit: "default", route: "/api/admin/users" },
  async () => json(200, { items: await adminService.listUsers() }),
);
