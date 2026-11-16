import { Register } from "@/shared/schemas";
import { prisma } from "@/server/db/prisma";
import { write } from "@/server/audit/audit";
import { hashPassword } from "@/server/auth/password";
import { clientIp } from "@/server/http/client-ip";
import { AppError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";

export const runtime = "nodejs";

const GENERIC = { ok: true as const };

/**
 * Public registration — always the same response body (no enumeration).
 * Creates CUSTOMER only.
 */
export const POST = withApi(
  {
    auth: false,
    body: Register,
    rateLimit: "register",
    route: "/api/auth/register",
  },
  async ({ body, requestId, request }) => {
    const ip = clientIp(request);
    const passwordHash = await hashPassword(body.password);
    try {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({ where: { email: body.email } });
        if (existing) {
          return;
        }
        const user = await tx.user.create({
          data: {
            email: body.email,
            passwordHash,
            role: "CUSTOMER",
          },
        });
        await write(tx, {
          actorId: user.id,
          actorRole: "CUSTOMER",
          action: "USER_REGISTERED",
          resourceType: "user",
          resourceId: user.id,
          outcome: "ALLOW",
          ip,
          requestId,
        });
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      // Unique constraint race → still generic success (no enumeration).
    }
    return json(201, GENERIC);
  },
);
