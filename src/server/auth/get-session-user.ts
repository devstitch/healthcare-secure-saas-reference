import "server-only";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { SessionUser } from "@/server/http/with-api";
import { resolveSessionFromToken, SESSION_COOKIE } from "./session";

export async function getSessionUser(now = new Date()): Promise<SessionUser> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value ?? null;
  const resolved = await resolveSessionFromToken(token, now);
  if (!resolved || !resolved.user.isActive) {
    redirect("/login?expired=1");
  }
  return {
    id: resolved.user.id,
    email: resolved.user.email,
    role: resolved.user.role,
    isActive: resolved.user.isActive,
  };
}

export function requireRole(
  user: SessionUser,
  roles: Array<"CUSTOMER" | "TEAM" | "ADMIN">,
): SessionUser {
  if (!roles.includes(user.role)) {
    notFound();
  }
  return user;
}
