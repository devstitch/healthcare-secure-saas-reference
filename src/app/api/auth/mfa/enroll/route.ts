import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as mfaService from "@/server/services/mfa.service";

export const runtime = "nodejs";

export const POST = withApi(
  { auth: true, rateLimit: "mfaChallenge", route: "/api/auth/mfa/enroll" },
  async ({ user, requestId, request }) => {
    const out = await mfaService.enrollMfa(user!, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, out);
  },
);
