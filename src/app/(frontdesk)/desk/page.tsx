import Link from "next/link";
import { CalendarClock, ChevronRight, UserPlus, Users } from "lucide-react";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.desk,
};

const links = [
  {
    href: "/desk/patients",
    label: "Patients",
    testId: "desk-patients-link",
    icon: Users,
  },
  {
    href: "/desk/patients/new",
    label: "Register patient",
    testId: "desk-register-link",
    icon: UserPlus,
  },
  {
    href: "/desk/schedule",
    label: "Schedule",
    testId: "desk-schedule-link",
    icon: CalendarClock,
  },
] as const;

export default function FrontDeskPage() {
  return (
    <div
      className="mx-auto max-w-[72rem] space-y-8 px-4 py-8 sm:px-6 sm:py-10"
      data-testid="front-desk"
    >
      <div>
        <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
          Front desk
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#64748B]">
          Register patients, look up records, and prepare visits — without clinical content.
        </p>
      </div>

      <nav
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        aria-label="Front desk sections"
      >
        {links.map(({ href, label, testId, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            data-testid={testId}
            className="group flex items-center gap-3 rounded-2xl border border-[#E6EAF2] bg-white px-4 py-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] transition-colors hover:border-[#BFD6FF] hover:bg-[#F3F7FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]"
          >
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8F1FF] text-[#0C5FFC] shadow-[0_6px_16px_-8px_rgba(12,95,252,0.55)]">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm font-semibold text-[#0B2A4A]">{label}</span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[#0B2A4A] transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        ))}
      </nav>
    </div>
  );
}
