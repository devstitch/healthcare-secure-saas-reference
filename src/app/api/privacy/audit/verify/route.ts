import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import { prisma } from "@/server/db";
import { verifyAuditChain } from "@/server/audit/verify";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PRIVACY_OFFICER"],
    rateLimit: "default",
    route: "/api/privacy/audit/verify",
  },
  async () => {
    const result = await verifyAuditChain(prisma);
    return json(200, {
      ok: result.ok,
      verifiedUpTo: result.verifiedUpTo,
      at: result.at,
    });
  },
);
