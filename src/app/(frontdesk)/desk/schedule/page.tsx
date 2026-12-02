import type { AppointmentView } from "@/client/api/healthcare";
import { ScheduleBoard } from "@/components/desk/ScheduleBoard";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getDeskSchedulePage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.deskSchedule,
};

type Props = {
  searchParams: Promise<{
    date?: string;
    range?: string;
    from?: string;
    to?: string;
    clinicianId?: string;
  }>;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function addUtcDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseDateOnly(value: string | undefined, fallback: string): string {
  return value && DATE_RE.test(value) ? value : fallback;
}

function dayBounds(isoDate: string): { from: string; to: string } {
  return {
    from: `${isoDate}T00:00:00.000Z`,
    to: `${isoDate}T23:59:59.999Z`,
  };
}

export default async function DeskSchedulePage({ searchParams }: Props) {
  const sp = await searchParams;
  const today = todayUtc();

  const explicitRange =
    (sp.from !== undefined && DATE_RE.test(sp.from)) ||
    (sp.to !== undefined && DATE_RE.test(sp.to)) ||
    (sp.date !== undefined && DATE_RE.test(sp.date));

  // Prefer explicit from/to; keep range+date for existing e2e links.
  let fromDate = parseDateOnly(sp.from, "");
  let toDate = parseDateOnly(sp.to, "");
  if (!fromDate || !toDate) {
    const date = parseDateOnly(sp.date, today);
    const range = sp.range === "week" ? "week" : "day";
    fromDate = date;
    toDate = range === "week" ? addUtcDays(date, 6) : date;
  }
  if (fromDate > toDate) {
    const swap = fromDate;
    fromDate = toDate;
    toDate = swap;
  }

  const clinicianId =
    sp.clinicianId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.clinicianId)
      ? sp.clinicianId
      : "";

  const user = await getSessionUser();

  const start = dayBounds(fromDate).from;
  const end = dayBounds(toDate).to;
  const query: {
    page: number;
    size: number;
    from?: string;
    to?: string;
    clinicianId?: string;
  } = {
    page: 1,
    size: 50,
    from: start,
    to: end,
  };
  if (clinicianId) query.clinicianId = clinicianId;

  const { list, clinicians } = await getDeskSchedulePage(user, query, "page");

  const items: AppointmentView[] = list.items.map((row) => ({
    id: row.id,
    scheduledAt: row.scheduledAt,
    status: row.status,
    clinicianId: row.clinicianId,
    version: row.version,
    durationMin: "durationMin" in row ? row.durationMin : undefined,
    visitType: "visitType" in row ? row.visitType : undefined,
    patient: row.patient,
  }));

  return (
    <div
      className="mx-auto max-w-full space-y-6 px-4 py-8 sm:px-6 sm:py-10"
      data-testid="desk-schedule-page"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
            Schedule
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#64748B]">
            Filter by date range and clinician. Visit types are neutral codes only — no clinical
            reasons.
          </p>
        </div>
        <div
          id="desk-schedule-header-actions"
          className="flex shrink-0 items-center pt-1"
        />
      </div>

      <ScheduleBoard
        initialItems={items}
        clinicians={clinicians}
        initialFrom={explicitRange ? fromDate : ""}
        initialTo={explicitRange ? toDate : ""}
        headingFrom={fromDate}
        headingTo={toDate}
        initialClinicianId={clinicianId}
      />
    </div>
  );
}
