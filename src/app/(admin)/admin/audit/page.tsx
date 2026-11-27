import type { Metadata } from "next";
import { AdminAuditPanel } from "@/components/admin/AdminAuditPanel";
import { pageTitle } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listAuditForAdmin } from "@/server/queries";

export const metadata: Metadata = {
  title: pageTitle("Security events"),
};

export default async function AdminAuditPage() {
  const user = await getSessionUser();
  const initialData = await listAuditForAdmin(
    user,
    { page: 1, size: 6 },
    { requestId: "page" },
  );

  return <AdminAuditPanel initialData={initialData} securityOnly />;
}
