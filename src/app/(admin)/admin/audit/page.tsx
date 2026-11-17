import type { Metadata } from "next";
import { AdminAuditPanel } from "@/components/admin/AdminAuditPanel";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Audit log"),
};

export default function AdminAuditPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <AdminAuditPanel />
    </main>
  );
}
