import type { Metadata } from "next";
import { CASE_PAGE_TITLES } from "@/lib/page-title";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.list,
};

export default function CasesPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">My cases</h1>
      <p className="text-muted-foreground">Case list arrives in H7.</p>
    </main>
  );
}
