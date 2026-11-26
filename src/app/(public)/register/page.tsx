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
      title="Create account"
      description="Please enter your details to get started."
      panelImage="sign_up"
      panelTitle="SecureFlow"
      panelBody="SecureFlow is the safest place for regulated client onboarding and document intake. Register as a customer and submit your first case today."
      footer={
        <p>
          Already a member?{" "}
          <Link
            className="font-semibold text-[var(--sf-blue,#0c5ffc)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue,#0c5ffc)]"
            href="/login"
          >
            Log in
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
