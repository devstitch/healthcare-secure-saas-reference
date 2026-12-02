import Link from "next/link";
import { FileHeart } from "lucide-react";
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
    <div
      className="relative mx-auto max-w-full space-y-6 px-4 py-10 sm:px-6"
      data-testid="care-chart-page"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <div>
        <p className="text-[0.75rem] text-[#64748B]">
          <Link href="/care/patients" className="hover:text-[#0C5FFC] hover:underline">
            My patients
          </Link>
          {" / "}
          <span className="font-medium text-[#0C5FFC]">Chart</span>
        </p>
        <div className="mt-3 flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5FFC] text-white shadow-[0_8px_20px_-10px_rgba(12,95,252,0.8)]">
            <FileHeart className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
              Patient chart
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Summary, appointments, intake, documents, and notes for this patient.
            </p>
          </div>
        </div>
      </div>

      <PatientChart
        chart={chart}
        allowedActions={allowedActions}
        actorDisplayName={user?.displayName ?? ""}
      />
    </div>
  );
}
