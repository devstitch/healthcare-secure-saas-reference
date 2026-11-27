import Link from "next/link";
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
    clinicianId?: string;
  }>;
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export default async function DeskSchedulePage({ searchParams }: Props) {
  const sp = await searchParams;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayUtc();
  const range = sp.range === "week" ? "week" : "day";
  const clinicianId =
    sp.clinicianId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.clinicianId)
      ? sp.clinicianId
      : "";

  const user = await getSessionUser();

  let query: {
    page: number;
    size: number;
    date?: string;
    from?: string;
    to?: string;
    clinicianId?: string;
  } = { page: 1, size: 50 };

  if (range === "day") {
    query = { ...query, date };
  } else {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    end.setUTCHours(23, 59, 59, 999);
    query = {
      ...query,
      from: start.toISOString(),
      to: end.toISOString(),
    };
  }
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
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10" data-testid="desk-schedule-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/desk" className="hover:underline">
            Front desk
          </Link>
          {" / "}
          Schedule
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Schedule
        </h1>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          Day or week view by clinician. Visit types are neutral codes only — no clinical reasons.
        </p>
      </div>

      <ScheduleBoard
        initialItems={items}
        clinicians={clinicians}
        initialDate={date}
        initialClinicianId={clinicianId}
        initialRange={range}
      />
    </div>
  );
}
