import type { Metadata } from "next";
import { ReviewCaseList } from "@/components/cases/ReviewCaseList";
import { CASE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listCasesForViewer } from "@/server/queries";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.review,
};

export default async function ReviewPage() {
  const user = await getSessionUser();
  const initialData = await listCasesForViewer(user, { page: 1, size: 20 });

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Assigned cases</h1>
      <ReviewCaseList initialData={initialData} />
    </main>
  );
}
