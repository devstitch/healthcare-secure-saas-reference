import Link from "next/link";
import { AppointmentCancelButton } from "@/components/portal/AppointmentCancelButton";
import { appointmentAllowedActions } from "@/client/api/healthcare";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getAppointmentForPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portalAppointments,
};

type Props = { params: Promise<{ id: string }> };

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

/** Opaque UUID only — wrong patient → Not Found (H18-T3 / HC-03). */
export default async function PatientAppointmentDetailPage({ params }: Props) {
  const { id } = await params;
  const user = await getSessionUser();
  const appt = await getAppointmentForPage(user, id, "page");
  const actions = appointmentAllowedActions(appt.status);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="appointment-detail">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/portal" className="hover:underline">
            My care
          </Link>
          {" / "}
          <Link href="/portal/appointments" className="hover:underline">
            Appointments
          </Link>
          {" / "}
          Appointment
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Appointment
        </h1>
      </div>

      <dl className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4 text-sm">
        <div>
          <dt className="text-[var(--sf-muted)]">When</dt>
          <dd className="font-medium text-[var(--sf-ink)]">{formatWhen(appt.scheduledAt)}</dd>
        </div>
        <div>
          <dt className="text-[var(--sf-muted)]">Status</dt>
          <dd className="font-medium text-[var(--sf-ink)]">{appt.status.replaceAll("_", " ")}</dd>
        </div>
        {"visitType" in appt && appt.visitType ? (
          <div>
            <dt className="text-[var(--sf-muted)]">Visit category</dt>
            <dd className="font-medium text-[var(--sf-ink)]">{String(appt.visitType)}</dd>
          </div>
        ) : null}
      </dl>

      {(appt.status === "SCHEDULED" ||
        appt.status === "CHECKED_IN" ||
        appt.status === "REQUESTED" ||
        appt.status === "COMPLETED") && (
        <p>
          <Link
            href={`/portal/appointments/${appt.id}/intake`}
            className="text-sm font-medium text-[var(--sf-blue)] hover:underline"
            data-testid="open-intake"
          >
            Open intake form
          </Link>
        </p>
      )}

      {actions.includes("cancel") ? (
        <AppointmentCancelButton appointmentId={appt.id} />
      ) : null}
    </div>
  );
}
