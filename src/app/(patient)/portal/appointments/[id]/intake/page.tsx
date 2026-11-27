import Link from "next/link";
import { IntakeWizard } from "@/components/portal/IntakeWizard";
import { coerceClinicalPayload } from "@/lib/clinical-payload";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getIntakePageForAppointment } from "@/server/queries";
import type { ClinicalPayloadInput } from "@/shared/schemas";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portalIntake,
};

type Props = { params: Promise<{ id: string }> };

export default async function PatientIntakePage({ params }: Props) {
  const { id } = await params;
  const user = await getSessionUser();
  const { appointment, intake, versions } = await getIntakePageForAppointment(user, id, "page");

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="intake-page">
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
          <Link href={`/portal/appointments/${appointment.id}`} className="hover:underline">
            Appointment
          </Link>
          {" / "}
          Intake
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Intake
        </h1>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          Complete your visit questionnaire. Drafts save on the server — not in this browser.
        </p>
      </div>

      {!intake ? (
        <p
          className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]"
          data-testid="intake-not-ready"
        >
          Intake opens after your appointment is scheduled. Current status:{" "}
          {appointment.status.replaceAll("_", " ")}.
        </p>
      ) : (
        <IntakeWizard
          initial={{
            id: intake.id,
            status: intake.status,
            versionNo: "versionNo" in intake ? Number(intake.versionNo) : 1,
            submittedAt: intake.submittedAt,
            clinical: coerceClinicalPayload(
              "clinical" in intake ? (intake.clinical as ClinicalPayloadInput) : undefined,
            ),
          }}
          versions={versions}
        />
      )}
    </div>
  );
}
