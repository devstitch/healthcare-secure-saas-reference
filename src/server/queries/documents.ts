import "server-only";

import type { SessionUser } from "@/server/http/with-api";
import * as documentsService from "@/server/services/documents.service";

export async function listDocumentsForViewer(user: SessionUser, caseId: string) {
  return documentsService.listDocuments(user, caseId, { requestId: "page" });
}
