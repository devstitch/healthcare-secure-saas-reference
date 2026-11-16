import "server-only";

import { notFound } from "next/navigation";
import type { SessionUser } from "@/server/http/with-api";
import { NotFoundError, ForbiddenError } from "@/server/http/errors";
import * as casesService from "@/server/services/cases.service";
import type { PaginationInput } from "@/shared/schemas";

export async function listCasesForViewer(user: SessionUser, page: PaginationInput) {
  return casesService.listCases(user, page, "page");
}

export async function getCaseForViewer(user: SessionUser, id: string) {
  try {
    return await casesService.getCase(user, id, { requestId: "page" });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ForbiddenError) {
      notFound();
    }
    throw error;
  }
}
