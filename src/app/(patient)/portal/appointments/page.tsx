import Link from "next/link";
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
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10" data-testid="patient-appointments">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/portal" className="hover:underline">
            My care
          </Link>
          {" / "}
          Appointments
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Appointments
        </h1>
        <p className="mt-2 text-sm text-[var(--sf-muted)]">
          Request a visit or cancel your own REQUESTED or SCHEDULED appointments.
        </p>
      </div>

      <RequestAppointmentForm patientId={patient.id} clinicianId={preferredClinician} />

      <section aria-labelledby="appt-list-heading" className="space-y-3">
        <h2 id="appt-list-heading" className="text-lg font-semibold text-[var(--sf-ink)]">
          Your appointments
        </h2>
        <AppointmentList items={items} />
      </section>
    </div>
  );
}
