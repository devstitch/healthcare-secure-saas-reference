import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarClock, FileText } from "lucide-react";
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

function SectionHeading({
  id,
  icon,
  children,
}: {
  id: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
        {icon}
      </span>
      <h2 id={id} className="text-lg font-semibold tracking-tight text-[#0F172A]">
        {children}
      </h2>
    </div>
  );
}

export default async function PatientPortalPage() {
  const user = await getSessionUser();
  const overview = await getPortalOverviewForPage(user, "page");

  return (
    <div
      className="relative mx-auto max-w-full space-y-10 px-4 py-10 sm:px-6"
      data-testid="patient-portal"
    >
      {/* Soft atmospheric wash behind the portal content */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <header>
        <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
          My care
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Upcoming appointments, intake status, and documents.
        </p>
      </header>

      <section aria-labelledby="upcoming-heading">
        <SectionHeading id="upcoming-heading" icon={<CalendarClock className="h-4 w-4" aria-hidden />}>
          Upcoming appointments
        </SectionHeading>

        {overview.upcoming.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white px-5 py-6 sm:px-6">
            <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:gap-5">
              <div className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E8F1FF] text-[#0C5FFC]">
                <CalendarClock className="h-7 w-7" aria-hidden />
              </div>
              <div className="hidden h-12 w-px shrink-0 bg-[#E6EAF2] sm:block" aria-hidden />
              <p className="text-sm text-[#64748B]">
                No upcoming appointments.{" "}
                <Link
                  href="/portal/appointments"
                  className="font-medium text-[#0C5FFC] underline underline-offset-2"
                >
                  Request one
                </Link>
                .
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {overview.upcoming.map((appt) => (
              <li
                key={appt.id}
                className="rounded-2xl border border-[#E6EAF2] bg-white px-5 py-4 shadow-[0_8px_24px_-20px_rgba(15,23,42,0.35)]"
                data-testid="overview-appointment"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                  <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
                    <CalendarClock className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="hidden h-10 w-px shrink-0 bg-[#E6EAF2] sm:block" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/portal/appointments/${appt.id}`}
                      className="text-sm font-semibold text-[#0C5FFC] underline underline-offset-2"
                    >
                      {formatWhen(appt.scheduledAt)}
                    </Link>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Status: {appt.status.replaceAll("_", " ")}
                      {appt.intakeStatus
                        ? ` · Intake: ${appt.intakeStatus.replaceAll("_", " ")}`
                        : " · Intake: not started"}
                      {" · "}
                      <Link
                        href={`/portal/appointments/${appt.id}/intake`}
                        className="text-[#0C5FFC] underline underline-offset-2"
                      >
                        Open intake
                      </Link>
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="docs-heading">
        <SectionHeading id="docs-heading" icon={<FileText className="h-4 w-4" aria-hidden />}>
          Documents
        </SectionHeading>
        <div className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white px-5 py-6 sm:px-6">
          <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:gap-5">
            <div className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E8F1FF] text-[#0C5FFC]">
              <FileText className="h-7 w-7" aria-hidden />
            </div>
            <div className="hidden h-12 w-px shrink-0 bg-[#E6EAF2] sm:block" aria-hidden />
            <p className="text-sm text-[#64748B]" data-testid="documents-count">
              {overview.documentsCount === 0
                ? "No documents yet."
                : `${overview.documentsCount} document${overview.documentsCount === 1 ? "" : "s"} on file.`}{" "}
              <Link
                href="/portal/documents"
                className="font-medium text-[#0C5FFC] underline underline-offset-2"
              >
                Manage documents
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
