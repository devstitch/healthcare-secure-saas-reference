import "server-only";

import * as adminService from "@/server/services/admin.service";
import * as casesService from "@/server/services/cases.service";
import type { SessionUser } from "@/server/http/with-api";

export async function listUsersForAdmin() {
  return adminService.listUsers();
}

export async function listAuditForAdmin(
  filters: Parameters<typeof adminService.listAudit>[0],
) {
  return adminService.listAudit(filters);
}

export async function listAllCasesForAdmin(user: SessionUser, page: { page: number; size: number }) {
  return casesService.listCases(user, page, "page");
}
