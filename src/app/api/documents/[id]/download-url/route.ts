import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as clinicalDocs from "@/server/services/clinical-documents.service";
import * as documentsService from "@/server/services/documents.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: true,
    params: IdParam,
    rateLimit: "downloadUrl",
    route: "/api/documents/[id]/download-url",
  },
  async ({ user, params, requestId, request }) => {
    const clinicalId = await clinicalDocs.findClinicalDocumentId(params.id);
    if (clinicalId) {
      return json(
        200,
        await clinicalDocs.issueDownloadUrl(user!, params.id, {
          requestId,
          ip: clientIp(request),
        }),
      );
    }
    const out = await documentsService.issueDownloadUrl(user!, params.id, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, out);
  },
);
