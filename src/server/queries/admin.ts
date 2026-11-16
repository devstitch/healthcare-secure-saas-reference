import "server-only";

import * as adminService from "@/server/services/admin.service";
import * as casesService from "@/server/services/cases.service";
import type { SessionUser } from "@/server/http/with-api";
import type { AuditQueryInput } from "@/shared/schemas";

export async function listUsersForAdmin(
  user: SessionUser,
  opts: { requestId: string; ip?: string | null },
) {
  return adminService.listUsers(user, opts);
}

export async function listAuditForAdmin(
  user: SessionUser,
  filters: AuditQueryInput,
  opts: { requestId: string; ip?: string | null },
) {
  return adminService.listAudit(user, filters, opts);
}

export async function listAllCasesForAdmin(user: SessionUser, page: { page: number; size: number }) {
  return casesService.listCases(user, page, "page");
}
