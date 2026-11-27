import { PrivacyAuditExplorer } from "@/components/privacy/PrivacyAuditExplorer";
import { PrivacyChainStatus } from "@/components/privacy/PrivacyChainStatus";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.privacyAudit,
};

export default function PrivacyAuditPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10" data-testid="privacy-audit-page">
      <header className="space-y-2">
        <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Audit explorer
        </h1>
        <p className="text-sm text-[var(--sf-muted)]">
          PHI access events with friendly labels. No clinical content is shown here.
        </p>
      </header>
      <PrivacyChainStatus />
      <PrivacyAuditExplorer />
    </div>
  );
}
