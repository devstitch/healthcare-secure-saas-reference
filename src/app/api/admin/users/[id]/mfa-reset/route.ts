import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as mfaService from "@/server/services/mfa.service";

export const runtime = "nodejs";

/** Step-up protected MFA reset (docs/healthcare/13). */
export const POST = withApi(
  {
    auth: ["ADMIN"],
    stepUp: true,
    params: IdParam,
    rateLimit: "default",
    route: "/api/admin/users/[id]/mfa-reset",
  },
  async ({ user, params, requestId, request }) => {
    await mfaService.resetMfa(user!, params.id, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, { ok: true });
  },
);
