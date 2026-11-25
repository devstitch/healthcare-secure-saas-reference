import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as docs from "@/server/services/clinical-documents.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: true,
    params: IdParam,
    rateLimit: "default",
    route: "/api/documents/[id]/view-url",
  },
  async ({ user, params, requestId, request }) =>
    json(
      200,
      await docs.issueViewUrl(user!, params.id, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
