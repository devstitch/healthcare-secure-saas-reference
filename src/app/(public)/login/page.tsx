import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { LoginForm } from "@/components/auth/LoginForm";
import { homeForRole, type SessionRole } from "@/client/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { resolveSessionFromToken, SESSION_COOKIE } from "@/server/auth/session";

function safeNextPath(raw: string | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("://")) {
    return null;
  }
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string; next?: string }>;
}) {
  const params = await searchParams;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value ?? null;
  const resolved = await resolveSessionFromToken(token);
  if (resolved?.user.isActive) {
    const next = safeNextPath(params.next);
    redirect(next ?? homeForRole(resolved.user.role as SessionRole));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-semibold leading-none tracking-tight">
            <CardTitle>Sign in</CardTitle>
          </h1>
          <CardDescription>SecureFlow client portal</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {params.expired === "1" ? (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm" role="status">
              Your session expired
            </p>
          ) : null}
          <LoginForm nextPath={safeNextPath(params.next) ?? undefined} />
          <p className="text-sm text-muted-foreground">
            No account?{" "}
            <Link className="underline" href="/register">
              Register
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
