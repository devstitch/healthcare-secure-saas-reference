import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { homeForRole, type SessionRole } from "@/client/session";
import {
  isWorkforceRole,
  resolveSessionFromToken,
  SESSION_COOKIE,
} from "@/server/auth/session";
import { safeNextPath } from "@/shared/security/safe-next-path";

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
    if (isWorkforceRole(resolved.user.role) && !resolved.session.mfaCompletedAt) {
      redirect("/mfa");
    }
    const next = safeNextPath(params.next);
    redirect(next ?? homeForRole(resolved.user.role as SessionRole));
  }

  return (
    <AuthShell
      title="Sign in"
      description="Please enter your details to access your workspace."
      panelImage="sign_in"
      panelTitle="SecureFlow"
      panelBody="SecureFlow is the safest place for regulated patient intake. Access to patient information is monitored."
      banner={
        <div className="space-y-3">
          <p
            className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-[var(--sf-ink,#171b26)]"
            role="note"
            data-testid="login-authorised-use-banner"
          >
            Authorised use only. Access to patient information is monitored.
          </p>
          {params.expired === "1" ? (
            <p
              className="rounded-lg border border-[var(--sf-border,#e5e7eb)] bg-slate-50 px-3.5 py-2.5 text-sm text-[var(--sf-ink,#171b26)]"
              role="status"
            >
              Your session expired. Sign in again to continue.
            </p>
          ) : null}
        </div>
      }
      footer={
        <p>
          Don&apos;t have an account?{" "}
          <Link
            className="font-semibold text-[var(--sf-blue,#0c5ffc)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue,#0c5ffc)]"
            href="/register"
          >
            Sign Up
          </Link>
        </p>
      }
    >
      <LoginForm nextPath={safeNextPath(params.next) ?? undefined} />
    </AuthShell>
  );
}
