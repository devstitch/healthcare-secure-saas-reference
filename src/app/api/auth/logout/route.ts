import { prisma } from "@/server/db/prisma";
import { write } from "@/server/audit/audit";
import {
  clearSessionCookieHeader,
  hashToken,
  invalidateSessionByTokenHash,
  parseSessionCookie,
} from "@/server/auth/session";
import { getEnv } from "@/server/config/env";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: true,
    rateLimit: "default",
    route: "/api/auth/logout",
  },
  async ({ user, requestId, request }) => {
    const ip = clientIp(request);
    const token = parseSessionCookie(request.headers.get("cookie"));
    if (token) {
      await invalidateSessionByTokenHash(hashToken(token));
    }
    if (user) {
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          actorId: user.id,
          actorRole: user.role,
          action: "AUTH_LOGOUT",
          resourceType: "user",
          resourceId: user.id,
          outcome: "ALLOW",
          ip,
          requestId,
        });
      });
    }
    const headers = new Headers();
    headers.set("Set-Cookie", clearSessionCookieHeader(getEnv().COOKIE_SECURE));
    return json(200, { ok: true }, { headers });
  },
);
