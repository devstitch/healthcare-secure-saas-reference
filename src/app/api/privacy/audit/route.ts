import { PrivacyAuditQuery } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as privacy from "@/server/services/privacy.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PRIVACY_OFFICER"],
    query: PrivacyAuditQuery,
    rateLimit: "default",
    route: "/api/privacy/audit",
  },
  async ({ user, query, requestId, request }) =>
    json(
      200,
      await privacy.listPrivacyAudit(user!, query, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
