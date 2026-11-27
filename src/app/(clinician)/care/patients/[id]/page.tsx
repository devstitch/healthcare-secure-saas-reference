import Link from "next/link";
import { PatientChart, type ClinicianChart } from "@/components/care/PatientChart";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getChartAllowedActions, getChartForViewer } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.chart,
};

type Props = { params: Promise<{ id: string }> };

/**
 * Opaque patient id only. Off-team / missing → Not Found with no chart markup (H23 / HC-01).
 */
export default async function CarePatientChartPage({ params }: Props) {
  const { id } = await params;
  const user = await getSessionUser();
  const chart = (await getChartForViewer(user, id, "page")) as ClinicianChart;
  const allowedActions = user ? await getChartAllowedActions(user, id) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="care-chart-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/care/patients" className="hover:underline">
            My patients
          </Link>
          {" / "}
          Chart
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Patient chart
        </h1>
      </div>

      <PatientChart
        chart={chart}
        allowedActions={allowedActions}
        actorDisplayName={user?.displayName ?? ""}
      />
    </div>
  );
}
