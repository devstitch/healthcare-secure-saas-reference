import type { Metadata } from "next";
import { ReviewCaseList } from "@/components/cases/ReviewCaseList";
import { CASE_PAGE_TITLES } from "@/lib/page-title";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.review,
};

export default function ReviewPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Assigned cases</h1>
      <ReviewCaseList />
    </main>
  );
}
