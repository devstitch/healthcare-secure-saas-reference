import type { Metadata } from "next";
import { TeamCaseDetailClient } from "@/components/cases/TeamCaseDetailClient";
import { CASE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getCaseForViewer } from "@/server/queries";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.detail,
};

export default async function TeamCaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const initialCase = await getCaseForViewer(user, id);

  return <TeamCaseDetailClient caseId={id} initialCase={initialCase} />;
}
