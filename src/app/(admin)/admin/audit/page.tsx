import type { Metadata } from "next";
import { AdminAuditPanel } from "@/components/admin/AdminAuditPanel";
import { pageTitle } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listAuditForAdmin } from "@/server/queries";

export const metadata: Metadata = {
  title: pageTitle("Audit log"),
};

export default async function AdminAuditPage() {
  const user = await getSessionUser();
  const page1 = await listAuditForAdmin(
    user,
    { page: 1, size: 20 },
    { requestId: "page" },
  );
  // Service page slice has no total yet — UI treats a full page as "more may exist".
  const initialData = {
    ...page1,
    total:
      page1.items.length < page1.size
        ? page1.items.length
        : page1.page * page1.size + 1,
  };

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <AdminAuditPanel initialData={initialData} />
    </main>
  );
}
