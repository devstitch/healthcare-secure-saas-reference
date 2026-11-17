import type { Metadata } from "next";
import { AdminCaseDetailClient } from "@/components/admin/AdminCaseDetailClient";
import { pageTitle } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getCaseForViewer, listUsersForAdmin } from "@/server/queries";

export const metadata: Metadata = {
  title: pageTitle("Case"),
};

export default async function AdminCaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const [initialCase, initialUsers] = await Promise.all([
    getCaseForViewer(user, id),
    listUsersForAdmin(user, { requestId: "page" }),
  ]);

  return (
    <AdminCaseDetailClient
      caseId={id}
      initialCase={initialCase}
      initialUsers={initialUsers}
    />
  );
}
