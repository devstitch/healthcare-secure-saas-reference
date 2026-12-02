import Link from "next/link";
import { UserPlus } from "lucide-react";
import { PatientSearchPanel } from "@/components/desk/PatientSearchPanel";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.deskPatients,
};

export default function DeskPatientsPage() {
  return (
    <div
      className="mx-auto max-w-full space-y-6 px-4 py-8 sm:px-6 sm:py-10"
      data-testid="desk-patients-page"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
            Patients
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#64748B]">
            Search by name and date of birth, or exact MRN. Terms stay out of the URL.
          </p>
        </div>
        <Link
          href="/desk/patients/new"
          data-testid="register-patient-link"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] shadow-sm hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]"
        >
          <UserPlus className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
          Register patient
        </Link>
      </div>

      <PatientSearchPanel />
    </div>
  );
}
