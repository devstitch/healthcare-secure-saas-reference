import { Login } from "@/shared/schemas";
import { prisma } from "@/server/db/prisma";
import { write } from "@/server/audit/audit";
import { dummyPasswordHash, verifyPassword } from "@/server/auth/password";
import {
  ABSOLUTE_TTL_MS,
  createSession,
  invalidateAllSessions,
  sessionCookieHeader,
} from "@/server/auth/session";
import { getEnv } from "@/server/config/env";
import { clientIp } from "@/server/http/client-ip";
import { UnauthenticatedError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";

export const runtime = "nodejs";

const GENERIC_FAIL = "Invalid email or password";

export const POST = withApi(
  {
    auth: false,
    body: Login,
    rateLimit: "login",
    route: "/api/auth/login",
  },
  async ({ body, requestId, request }) => {
    const ip = clientIp(request);
    const userAgent = request.headers.get("user-agent");
    const env = getEnv();

    const user = await prisma.user.findUnique({ where: { email: body.email } });
    const hash = user?.passwordHash ?? (await dummyPasswordHash());
    const ok = await verifyPassword(hash, body.password);

    if (!user || !user.isActive || !ok) {
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          actorId: user?.id ?? null,
          actorRole: user?.role ?? null,
          action: "AUTH_LOGIN_FAILURE",
          resourceType: "user",
          resourceId: user?.id ?? null,
          outcome: "DENY",
          // Never store raw email — hashed/omitted
          reason: "invalid_credentials",
          ip,
          requestId,
        });
      });
      throw new UnauthenticatedError(GENERIC_FAIL);
    }

    // Rotate: drop prior sessions for this user then mint a fresh one.
    await invalidateAllSessions(user.id);
    const { token } = await createSession({
      userId: user.id,
      ip,
      userAgent,
    });

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "AUTH_LOGIN_SUCCESS",
        resourceType: "user",
        resourceId: user.id,
        outcome: "ALLOW",
        ip,
        requestId,
      });
    });

    const headers = new Headers();
    headers.set(
      "Set-Cookie",
      sessionCookieHeader(token, {
        secure: env.COOKIE_SECURE,
        maxAgeSeconds: Math.floor(ABSOLUTE_TTL_MS / 1000),
      }),
    );
    return json(200, { ok: true }, { headers });
  },
);
