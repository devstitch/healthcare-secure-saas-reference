import Link from "next/link";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.desk,
};

export default function FrontDeskPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="front-desk">
      <div>
        <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Front desk
        </h1>
        <p className="mt-2 text-sm text-[var(--sf-muted)]">
          Register patients, look up records, and prepare visits — without clinical content.
        </p>
      </div>

      <nav className="flex flex-wrap gap-4 text-sm" aria-label="Front desk sections">
        <Link
          href="/desk/patients"
          className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3 font-medium text-[var(--sf-blue)] hover:underline"
          data-testid="desk-patients-link"
        >
          Patients
        </Link>
        <Link
          href="/desk/patients/new"
          className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3 font-medium text-[var(--sf-blue)] hover:underline"
          data-testid="desk-register-link"
        >
          Register patient
        </Link>
        <Link
          href="/desk/schedule"
          className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3 font-medium text-[var(--sf-blue)] hover:underline"
          data-testid="desk-schedule-link"
        >
          Schedule
        </Link>
      </nav>
    </div>
  );
}
