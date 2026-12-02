import Link from "next/link";
import { History } from "lucide-react";
import type { AccessReportRow } from "@/client/api/healthcare";
import { AccessReportPanel } from "@/components/portal/AccessReportPanel";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getMyAccessReportForPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portalAccessReport,
};

export default async function PortalAccessReportPage() {
  const user = await getSessionUser();
  const rows = (await getMyAccessReportForPage(user, "page")) as AccessReportRow[];

  return (
    <div
      className="relative mx-auto max-w-full space-y-6 px-4 py-10 sm:px-6"
      data-testid="portal-access-report-page"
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
          <Link href="/portal" className="hover:text-[#0C5FFC] hover:underline">
            My care
          </Link>
          {" / "}
          <span className="font-medium text-[#0C5FFC]">Access report</span>
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5FFC] text-white shadow-[0_8px_20px_-10px_rgba(12,95,252,0.8)]">
            <History className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
              Who accessed my record
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Staff role, name, what they did, and when — without clinical details.
            </p>
          </div>
        </div>
      </div>

      <AccessReportPanel initial={rows} />
    </div>
  );
}
