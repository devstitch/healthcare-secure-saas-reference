import type { Metadata } from "next";
import { CaseForm } from "@/components/cases/CaseForm";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("New case"),
};

export default function NewCasePage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Start a new case</h1>
      <CaseForm mode="create" />
    </main>
  );
}
