import type { Metadata } from "next";
import { CaseList } from "@/components/cases/CaseList";
import { CASE_PAGE_TITLES } from "@/lib/page-title";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.list,
};

export default function CasesPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">My cases</h1>
      <CaseList />
    </main>
  );
}
