import { BreakGlass } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as breakGlassService from "@/server/services/break-glass.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    // Any signed-in user reaches the service, so a non-admin attempt is audited by
    // can("breakglass:start") instead of being refused silently by the role gate.
    auth: true,
    body: BreakGlass,
    rateLimit: "default",
    route: "/api/admin/break-glass",
  },
  async ({ user, body, requestId, request }) => {
    const out = await breakGlassService.startBreakGlass(user!, body, {
      requestId,
      ip: clientIp(request),
    });
    return json(201, out);
  },
);
