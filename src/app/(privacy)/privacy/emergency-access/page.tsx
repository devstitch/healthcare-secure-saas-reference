import { PrivacyEmergencyQueue } from "@/components/privacy/PrivacyEmergencyQueue";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.privacyEmergency,
};

export default function PrivacyEmergencyAccessPage() {
  return (
    <div
      className="mx-auto max-w-3xl space-y-6 px-4 py-10"
      data-testid="privacy-emergency-page"
    >
      <header className="space-y-2">
        <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Emergency access review
        </h1>
        <p className="text-sm text-[var(--sf-muted)]">
          For each grant: who, which patient, reason, what was accessed, then Appropriate /
          Inappropriate / Needs follow-up. Notes are required for Inappropriate.
        </p>
      </header>
      <PrivacyEmergencyQueue />
    </div>
  );
}
