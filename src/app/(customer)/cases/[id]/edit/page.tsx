import type { Metadata } from "next";
import { CaseEditClient } from "@/components/cases/CaseEditClient";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Edit case"),
};

export default async function EditCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main>
      <CaseEditClient caseId={id} />
    </main>
  );
}
