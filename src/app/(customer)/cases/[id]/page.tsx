import type { Metadata } from "next";
import { CaseDetailClient } from "@/components/cases/CaseDetailClient";
import { CASE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getCaseForViewer } from "@/server/queries";

export const metadata: Metadata = {
  // Safe title — never put customer name/email/ID here (H6-T4).
  title: CASE_PAGE_TITLES.detail,
};

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const initialCase = await getCaseForViewer(user, id);

  return <CaseDetailClient caseId={id} initialCase={initialCase} />;
}
