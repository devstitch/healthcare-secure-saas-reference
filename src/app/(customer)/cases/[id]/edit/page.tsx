import type { Metadata } from "next";
import { CaseEditClient } from "@/components/cases/CaseEditClient";
import { pageTitle } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getCaseForViewer } from "@/server/queries";

export const metadata: Metadata = {
  title: pageTitle("Edit case"),
};

export default async function EditCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const initialCase = await getCaseForViewer(user, id);

  return (
    <main>
      <CaseEditClient caseId={id} initialCase={initialCase} />
    </main>
  );
}
