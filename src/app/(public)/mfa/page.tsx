import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { MfaChallengeForm } from "@/components/auth/MfaChallengeForm";
import { MfaEnrollForm } from "@/components/auth/MfaEnrollForm";
import { homeForRole, type SessionRole } from "@/client/session";
import { getOptionalSessionUser } from "@/server/auth/get-session-user";
import { isWorkforceRole } from "@/server/auth/session";
import { getMfaEnrollmentStatus } from "@/server/queries/mfa";
import { loginRedirectUrl } from "@/shared/security/safe-next-path";

export const metadata = {
  title: "Multi-factor authentication — SecureFlow",
};

/**
 * FH-17 / H17: workforce MFA gate. Uses getOptionalSessionUser (not getSessionUser)
 * so we do not redirect-loop on /mfa.
 */
export default async function MfaPage() {
  const user = await getOptionalSessionUser();
  if (!user) {
    redirect(loginRedirectUrl({ expired: true, next: "/mfa" }));
  }
  if (!isWorkforceRole(user.role)) {
    redirect(homeForRole(user.role as SessionRole));
  }
  if (user.mfaCompletedAt) {
    redirect(homeForRole(user.role as SessionRole));
  }

  const { enrolled } = await getMfaEnrollmentStatus(user.id);

  return (
    <AuthShell
      title={enrolled ? "Confirm it’s you" : "Set up multi-factor authentication"}
      description={
        enrolled
          ? "Enter the code from your authenticator app or a recovery code."
          : "Workforce accounts require an authenticator app before accessing patient information."
      }
      panelImage="sign_in"
      panelTitle="SecureFlow"
      panelBody="Access to patient information is monitored. Multi-factor authentication protects every staff session."
      footer={<p className="text-sm text-[var(--sf-muted,#5b6475)]">Authorised use only.</p>}
    >
      {enrolled ? <MfaChallengeForm /> : <MfaEnrollForm />}
    </AuthShell>
  );
}
