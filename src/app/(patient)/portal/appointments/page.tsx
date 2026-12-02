import Link from "next/link";
import { ArrowRight, CalendarPlus, History } from "lucide-react";
import { AppointmentList } from "@/components/portal/AppointmentList";
import { RequestAppointmentForm } from "@/components/portal/RequestAppointmentForm";
import type { AppointmentView } from "@/client/api/healthcare";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getMyPatientForPage, listAppointmentsForPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portalAppointments,
};

export default async function PatientAppointmentsPage() {
  const user = await getSessionUser();
  const patient = await getMyPatientForPage(user, "page");
  const list = await listAppointmentsForPage(user, { page: 1, size: 50 }, "page");
  const items = list.items as AppointmentView[];
  const preferredClinician =
    items.find((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")?.clinicianId ?? null;

  return (
    <div
      className="relative mx-auto max-w-full space-y-8 px-4 py-10 sm:px-6"
      data-testid="patient-appointments"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <div>
        <p className="text-[0.75rem] text-[#64748B]">
          <Link href="/portal" className="hover:text-[#0C5FFC] hover:underline">
            My care
          </Link>
          {" / "}
          <span className="font-medium text-[#0C5FFC]">Appointments</span>
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5FFC] text-white shadow-[0_8px_20px_-10px_rgba(12,95,252,0.8)]">
            <CalendarPlus className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
              Appointments
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Request a visit or cancel your own REQUESTED or SCHEDULED appointments.
            </p>
          </div>
        </div>
      </div>

      <RequestAppointmentForm patientId={patient.id} clinicianId={preferredClinician} />

      <section aria-labelledby="appt-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
              <History className="h-4 w-4" aria-hidden />
            </span>
            <h2 id="appt-list-heading" className="text-lg font-semibold text-[#0F172A]">
              Your appointments
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B]">
            View all
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </div>
        <AppointmentList items={items} />
      </section>
    </div>
  );
}
