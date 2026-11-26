import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { homeForRole, type SessionRole } from "@/client/session";
import { resolveSessionFromToken, SESSION_COOKIE } from "@/server/auth/session";

export default async function RegisterPage() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value ?? null;
  const resolved = await resolveSessionFromToken(token);
  if (resolved?.user.isActive) {
    redirect(homeForRole(resolved.user.role as SessionRole));
  }

  return (
    <AuthShell
      title="Create patient account"
      description="Register to open your care portal — appointments, intake, and shared documents."
      panelImage="sign_up"
      panelTitle="SecureFlow"
      panelBody="Register as a patient to manage your own record. Workforce accounts are provisioned by clinic administrators."
      footer={
        <p>
          Already registered?{" "}
          <Link
            className="font-semibold text-[var(--sf-blue,#0c5ffc)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue,#0c5ffc)]"
            href="/login"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
