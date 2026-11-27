import Link from "next/link";
import { PatientSearchPanel } from "@/components/desk/PatientSearchPanel";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.deskPatients,
};

export default function DeskPatientsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="desk-patients-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--sf-muted)]">
            <Link href="/desk" className="hover:underline">
              Front desk
            </Link>
            {" / "}
            Patients
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
            Patients
          </h1>
          <p className="mt-1 text-sm text-[var(--sf-muted)]">
            Search by name and date of birth, or exact MRN. Terms stay out of the URL.
          </p>
        </div>
        <Link
          href="/desk/patients/new"
          className="text-sm font-medium text-[var(--sf-blue)] underline underline-offset-2"
          data-testid="register-patient-link"
        >
          Register patient
        </Link>
      </div>

      <PatientSearchPanel />
    </div>
  );
}
