import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as mfaService from "@/server/services/mfa.service";

export const runtime = "nodejs";

/** Local/demo only — marks session MFA-complete; 404 in production. */
export const POST = withApi(
  {
    auth: true,
    rateLimit: "mfaChallenge",
    route: "/api/auth/mfa/skip",
  },
  async ({ user }) => {
    await mfaService.skipMfaLocal(user!);
    return json(200, { ok: true });
  },
);
