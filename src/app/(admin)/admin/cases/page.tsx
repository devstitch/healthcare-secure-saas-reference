import type { Metadata } from "next";
import { AdminCasesPanel } from "@/components/admin/AdminCasesPanel";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Cases"),
};

export default function AdminCasesPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Cases</h1>
      <AdminCasesPanel />
    </main>
  );
}
