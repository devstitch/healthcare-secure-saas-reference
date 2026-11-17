import type { Metadata } from "next";
import { TeamCaseDetailClient } from "@/components/cases/TeamCaseDetailClient";
import { CASE_PAGE_TITLES } from "@/lib/page-title";

export const metadata: Metadata = {
  title: CASE_PAGE_TITLES.detail,
};

export default async function TeamCaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TeamCaseDetailClient caseId={id} />;
}
