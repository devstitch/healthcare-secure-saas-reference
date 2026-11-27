import Link from "next/link";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getPortalOverviewForPage } from "@/server/queries";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portal,
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

export default async function PatientPortalPage() {
  const user = await getSessionUser();
  const overview = await getPortalOverviewForPage(user, "page");

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10" data-testid="patient-portal">
      <header>
        <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          My care
        </h1>
        <p className="mt-2 text-sm text-[var(--sf-muted)]">
          Upcoming appointments, intake status, and documents.
        </p>
        <nav className="mt-4 flex flex-wrap gap-3 text-sm" aria-label="Portal sections">
          <Link
            className="text-[var(--sf-blue)] underline underline-offset-2"
            href="/portal/profile"
          >
            Profile
          </Link>
          <Link
            className="text-[var(--sf-blue)] underline underline-offset-2"
            href="/portal/appointments"
          >
            Appointments
          </Link>
          <Link
            className="text-[var(--sf-blue)] underline underline-offset-2"
            href="/portal/documents"
          >
            Documents
          </Link>
          <Link
            className="text-[var(--sf-blue)] underline underline-offset-2"
            href="/portal/access-report"
          >
            Access report
          </Link>
        </nav>
      </header>

      <section aria-labelledby="upcoming-heading" className="space-y-3">
        <h2 id="upcoming-heading" className="text-lg font-semibold text-[var(--sf-ink)]">
          Upcoming appointments
        </h2>
        {overview.upcoming.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]">
            No upcoming appointments.{" "}
            <Link
              href="/portal/appointments"
              className="text-[var(--sf-blue)] underline underline-offset-2"
            >
              Request one
            </Link>
            .
          </p>
        ) : (
          <ul className="space-y-3">
            {overview.upcoming.map((appt) => (
              <li
                key={appt.id}
                className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3"
                data-testid="overview-appointment"
              >
                <Link
                  href={`/portal/appointments/${appt.id}`}
                  className="text-sm font-medium text-[var(--sf-blue)] underline underline-offset-2"
                >
                  {formatWhen(appt.scheduledAt)}
                </Link>
                <p className="mt-1 text-xs text-[var(--sf-muted)]">
                  Status: {appt.status.replaceAll("_", " ")}
                  {appt.intakeStatus
                    ? ` · Intake: ${appt.intakeStatus.replaceAll("_", " ")}`
                    : " · Intake: not started"}
                  {" · "}
                  <Link
                    href={`/portal/appointments/${appt.id}/intake`}
                    className="text-[var(--sf-blue)] underline underline-offset-2"
                  >
                    Open intake
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="docs-heading">
        <h2 id="docs-heading" className="text-lg font-semibold text-[var(--sf-ink)]">
          Documents
        </h2>
        <p className="mt-2 text-sm text-[var(--sf-muted)]" data-testid="documents-count">
          {overview.documentsCount === 0
            ? "No documents yet."
            : `${overview.documentsCount} document${overview.documentsCount === 1 ? "" : "s"} on file.`}{" "}
          <Link
            href="/portal/documents"
            className="text-[var(--sf-blue)] underline underline-offset-2"
          >
            Manage documents
          </Link>
        </p>
      </section>
    </div>
  );
}
