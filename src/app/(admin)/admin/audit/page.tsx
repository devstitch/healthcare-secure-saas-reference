import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Audit log"),
};

export default function AdminAuditPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <p className="text-muted-foreground">Audit viewer arrives in H13.</p>
    </main>
  );
}
