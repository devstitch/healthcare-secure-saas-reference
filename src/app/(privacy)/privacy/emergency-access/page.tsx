import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { PrivacyEmergencyQueue } from "@/components/privacy/PrivacyEmergencyQueue";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.privacyEmergency,
};

export default function PrivacyEmergencyAccessPage() {
  return (
    <div
      className="relative mx-auto max-w-full space-y-6 px-4 py-10 sm:px-6"
      data-testid="privacy-emergency-page"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(185,28,28,0.10)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.08)_0%,transparent_70%)]" />
      </div>

      <header>
        <p className="text-[0.75rem] text-[#64748B]">
          <Link href="/privacy" className="hover:text-[#0C5FFC] hover:underline">
            Privacy
          </Link>
          {" / "}
          <span className="font-medium text-[#B91C1C]">Emergency review</span>
        </p>
        <div className="mt-3 flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B91C1C] text-white shadow-[0_8px_20px_-10px_rgba(185,28,28,0.8)]">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
              Emergency access review
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#64748B]">
              For each grant: who, which patient, reason, what was accessed, then Appropriate /
              Inappropriate / Needs follow-up. Notes are required for Inappropriate.
            </p>
          </div>
        </div>
      </header>

      <PrivacyEmergencyQueue />
    </div>
  );
}
