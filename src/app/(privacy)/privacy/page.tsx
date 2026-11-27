import Link from "next/link";
import { PrivacyChainStatus } from "@/components/privacy/PrivacyChainStatus";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.privacy,
};

export default function PrivacyHomePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10" data-testid="privacy-home">
      <header className="space-y-2">
        <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Privacy
        </h1>
        <p className="text-sm text-[var(--sf-muted,#5b6475)]">
          Review who accessed patient records, export access reports, and determine whether
          emergency access was appropriate.
        </p>
      </header>

      <PrivacyChainStatus />

      <nav className="grid gap-3 sm:grid-cols-2" aria-label="Privacy tools">
        <Link
          href="/privacy/audit"
          className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 text-[var(--sf-ink)] transition hover:border-[var(--sf-blue)]"
          data-testid="privacy-link-audit"
        >
          <p className="font-medium">Audit explorer</p>
          <p className="mt-1 text-sm text-[var(--sf-muted)]">
            Filter access events by patient, actor, emergency flag, and date.
          </p>
        </Link>
        <Link
          href="/privacy/emergency-access"
          className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 text-[var(--sf-ink)] transition hover:border-[var(--sf-blue)]"
          data-testid="privacy-link-emergency"
        >
          <p className="font-medium">Emergency review</p>
          <p className="mt-1 text-sm text-[var(--sf-muted)]">
            Queue of emergency-access grants awaiting appropriateness review.
          </p>
        </Link>
      </nav>
    </div>
  );
}
