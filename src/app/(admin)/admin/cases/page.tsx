import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Cases"),
};

export default function AdminCasesPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Cases</h1>
      <p className="text-muted-foreground">Admin case list arrives in H13.</p>
    </main>
  );
}
