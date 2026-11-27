import Link from "next/link";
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
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="portal-access-report-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/portal" className="hover:underline">
            My care
          </Link>
          {" / "}
          Access report
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Who accessed my record
        </h1>
      </div>

      <AccessReportPanel initial={rows} />
    </div>
  );
}
