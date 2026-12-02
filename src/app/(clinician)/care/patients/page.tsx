import Link from "next/link";
import { AlertTriangle, CalendarClock, ClipboardCheck, Stethoscope } from "lucide-react";
import { CarePatientSearch } from "@/components/care/CarePatientSearch";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { cn } from "@/lib/utils";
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
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(d);
}

function intakeTone(status: string | null): string {
  if (!status) return "bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]";
  if (status === "SUBMITTED" || status === "REVIEWED") {
    return "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]";
  }
  if (status === "DRAFT") return "bg-[#FFFBEB] text-[#B45309] ring-[#FDE68A]";
  return "bg-[#E8F1FF] text-[#0C5FFC] ring-[#BFDBFE]";
}

export default async function CarePatientsPage() {
  const user = await getSessionUser();
  const patients = await getCarePatientsForPage(user, "page");

  return (
    <div
      className="relative mx-auto max-w-full space-y-8 px-4 py-10 sm:px-6"
      data-testid="care-patients-page"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.75rem] text-[#64748B]">
            <span className="font-medium text-[#0C5FFC]">My patients</span>
          </p>
          <div className="mt-3 flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5FFC] text-white shadow-[0_8px_20px_-10px_rgba(12,95,252,0.8)]">
              <Stethoscope className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
                My patients
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-[#64748B]">
                Care-team patients only. Search stays out of the URL.
              </p>
            </div>
          </div>
        </div>
        <Link
          href="/care/emergency-access"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-4 text-sm font-medium text-[#B91C1C] hover:bg-[#FEE2E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden />
          Emergency access
        </Link>
      </div>

      <CarePatientSearch />

      <section aria-labelledby="care-roster-heading" className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <ClipboardCheck className="h-4 w-4" aria-hidden />
          </span>
          <h2 id="care-roster-heading" className="text-lg font-semibold text-[#0F172A]">
            Care team roster
          </h2>
        </div>

        {patients.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white p-6 text-sm text-[#64748B]">
            No patients on your care team yet.
          </p>
        ) : (
          <ul
            className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
            data-testid="care-roster"
          >
            {patients.map((p, index) => (
              <li
                key={p.id}
                className={cn(
                  "flex flex-wrap items-center gap-4 px-4 py-4 sm:flex-nowrap sm:px-5",
                  index > 0 && "border-t border-[#EEF2F7]",
                )}
                data-testid="care-roster-row"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
                  <Stethoscope className="h-4 w-4" aria-hidden />
                </span>

                <div className="min-w-0 flex-1">
                  <Link
                    href={`/care/patients/${p.id}`}
                    className="text-sm font-semibold text-black hover:underline"
                    data-testid="care-open-chart"
                  >
                    {p.legalName}
                  </Link>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                    <span className="[font-family:var(--font-home-mono),monospace]">{p.mrn}</span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                      Next: {formatWhen(p.nextAppointmentAt)}
                      {p.nextAppointmentStatus
                        ? ` (${p.nextAppointmentStatus.replaceAll("_", " ")})`
                        : ""}
                    </span>
                  </p>
                </div>

                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold ring-1 ring-inset",
                    intakeTone(p.intakeStatus),
                  )}
                >
                  Intake: {p.intakeStatus ? p.intakeStatus.replaceAll("_", " ") : "not started"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
