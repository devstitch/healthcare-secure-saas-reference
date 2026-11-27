import Link from "next/link";
import { EmergencyAccessForm } from "@/components/care/EmergencyAccessForm";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.emergency,
};

/**
 * Exact-MRN emergency access only — no browse/search (H27 / HC-08).
 */
export default function EmergencyAccessPage() {
  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-10" data-testid="emergency-access-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/care/patients" className="hover:underline">
            My patients
          </Link>
          {" / "}
          Emergency access
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Emergency access
        </h1>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          Use only when you are not on the care team and immediate chart access is required.
        </p>
      </div>

      <EmergencyAccessForm />
    </div>
  );
}
