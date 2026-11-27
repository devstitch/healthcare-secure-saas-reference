import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { MfaEnrollForm } from "@/components/auth/MfaEnrollForm";
import { homeForRole, type SessionRole } from "@/client/session";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getOptionalSessionUser } from "@/server/auth/get-session-user";
import { isWorkforceRole } from "@/server/auth/session";
import { getMfaEnrollmentStatus } from "@/server/queries/mfa";
import { loginRedirectUrl } from "@/shared/security/safe-next-path";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.mfa,
};

/** H17: workforce MFA enrolment with local QR (no external QR service). */
export default async function MfaSetupPage() {
  const user = await getOptionalSessionUser();
  if (!user) {
    redirect(loginRedirectUrl({ expired: true, next: "/mfa/setup" }));
  }
  if (!isWorkforceRole(user.role)) {
    redirect(homeForRole(user.role as SessionRole));
  }
  if (user.mfaCompletedAt) {
    redirect(homeForRole(user.role as SessionRole));
  }

  const { enrolled } = await getMfaEnrollmentStatus(user.id);
  if (enrolled) {
    redirect("/mfa");
  }

  return (
    <AuthShell
      title={
        <>
          Set up
          <br />
          multi-factor authentication
        </>
      }
      description="Workforce accounts require an authenticator app before accessing patient information."
      panelImage="sign_in"
      panelTitle="SecureFlow"
      panelBody="Access to patient information is monitored. Multi-factor authentication protects every staff session."
      footer={<p className="text-sm text-[var(--sf-muted,#5b6475)]">Authorised use only.</p>}
    >
      <MfaEnrollForm />
    </AuthShell>
  );
}
