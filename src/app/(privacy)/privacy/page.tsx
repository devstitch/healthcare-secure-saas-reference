import Link from "next/link";
import { AlertTriangle, ArrowRight, ScrollText, Shield } from "lucide-react";
import { PrivacyChainStatus } from "@/components/privacy/PrivacyChainStatus";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.privacy,
};

export default function PrivacyHomePage() {
  return (
    <div
      className="relative mx-auto max-w-full space-y-8 px-4 py-10 sm:px-6"
      data-testid="privacy-home"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <header>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5FFC] text-white shadow-[0_8px_20px_-10px_rgba(12,95,252,0.8)]">
            <Shield className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
              Privacy
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#64748B]">
              Review who accessed patient records, export access reports, and determine whether
              emergency access was appropriate.
            </p>
          </div>
        </div>
      </header>

      <PrivacyChainStatus />

      <nav className="grid gap-4 sm:grid-cols-2" aria-label="Privacy tools">
        <Link
          href="/privacy/audit"
          className="group rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] transition hover:border-[#BFDBFE] hover:bg-[#F8FBFF]"
          data-testid="privacy-link-audit"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <ScrollText className="h-5 w-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[#0F172A]">Audit explorer</p>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Filter access events by patient, actor, emergency flag, and date.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0C5FFC]">
            Open explorer
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>
        <Link
          href="/privacy/emergency-access"
          className="group rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] transition hover:border-[#FECACA] hover:bg-[#FFF8F8]"
          data-testid="privacy-link-emergency"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[#0F172A]">Emergency review</p>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Queue of emergency-access grants awaiting appropriateness review.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#B91C1C]">
            Open queue
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>
      </nav>
    </div>
  );
}
