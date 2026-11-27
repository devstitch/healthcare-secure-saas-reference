import Link from "next/link";
import { CarePatientSearch } from "@/components/care/CarePatientSearch";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getCarePatientsForPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.care,
};

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

export default async function CarePatientsPage() {
  const user = await getSessionUser();
  const patients = await getCarePatientsForPage(user, "page");

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10" data-testid="care-patients-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/care" className="hover:underline">
            My patients
          </Link>
          {" / "}
          List
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          My patients
        </h1>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          Care-team patients only. Search never leaves this browser URL.{" "}
          <Link
            href="/care/emergency-access"
            className="text-[var(--sf-blue)] underline underline-offset-2"
          >
            Emergency access
          </Link>{" "}
          uses an exact MRN on a separate screen.
        </p>
      </div>

      <CarePatientSearch />

      <section aria-labelledby="care-roster-heading" className="space-y-3">
        <h2 id="care-roster-heading" className="text-lg font-semibold text-[var(--sf-ink)]">
          Care team roster
        </h2>
        {patients.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]">
            No patients on your care team yet.
          </p>
        ) : (
          <ul className="space-y-3" data-testid="care-roster">
            {patients.map((p) => (
              <li
                key={p.id}
                className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3"
                data-testid="care-roster-row"
              >
                <Link
                  href={`/care/patients/${p.id}`}
                  className="text-sm font-medium text-[var(--sf-blue)] underline underline-offset-2"
                  data-testid="care-open-chart"
                >
                  {p.legalName}
                </Link>
                <p className="mt-1 text-xs text-[var(--sf-muted)]">
                  {p.mrn}
                  {" · Next: "}
                  {formatWhen(p.nextAppointmentAt)}
                  {p.nextAppointmentStatus
                    ? ` (${p.nextAppointmentStatus.replaceAll("_", " ")})`
                    : ""}
                  {" · Intake: "}
                  {p.intakeStatus ? p.intakeStatus.replaceAll("_", " ") : "not started"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
