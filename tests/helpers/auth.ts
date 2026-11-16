import { PrismaClient } from "@prisma/client";
import { hashPassword } from "@/server/auth/password";
import { SESSION_COOKIE, createSession } from "@/server/auth/session";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { callRoute } from "./call-route";

export const ORIGIN = "http://localhost:3000";

export function cookieHeader(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}`;
}

export function tokenFromSetCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  const match = raw.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  if (!match) throw new Error("missing session cookie");
  return decodeURIComponent(match[1]!);
}

export async function ensureUser(
  prisma: PrismaClient,
  input: { email: string; role: "CUSTOMER" | "TEAM" | "ADMIN"; password?: string },
) {
  const password = input.password ?? "CorrectHorseBattery!";
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    return { user: existing, password };
  }
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash: await hashPassword(password),
      role: input.role,
    },
  });
  return { user, password };
}

export async function loginAs(
  email: string,
  password = "CorrectHorseBattery!",
): Promise<{ token: string; cookie: string }> {
  const res = await callRoute(loginPost, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ email, password }),
  });
  if (res.status !== 200) {
    throw new Error(`login failed: ${res.status} ${await res.text()}`);
  }
  const token = tokenFromSetCookie(res);
  return { token, cookie: cookieHeader(token) };
}

export async function sessionFor(userId: string): Promise<{ token: string; cookie: string }> {
  const { token } = await createSession({ userId });
  return { token, cookie: cookieHeader(token) };
}
