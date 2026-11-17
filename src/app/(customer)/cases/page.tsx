import type { Metadata } from "next";
import { CaseList } from "@/components/cases/CaseList";
import { CASE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listCasesForViewer } from "@/server/queries";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.list,
};

export default async function CasesPage() {
  const user = await getSessionUser();
  const initialData = await listCasesForViewer(user, { page: 1, size: 10 });

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">My cases</h1>
      <CaseList initialData={initialData} />
    </main>
  );
}
