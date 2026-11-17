import type { Metadata } from "next";
import { AdminCasesPanel } from "@/components/admin/AdminCasesPanel";
import { pageTitle } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listAllCasesForAdmin } from "@/server/queries";

export const metadata: Metadata = {
  title: pageTitle("Cases"),
};

export default async function AdminCasesPage() {
  const user = await getSessionUser();
  const initialData = await listAllCasesForAdmin(user, { page: 1, size: 50 });

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Cases</h1>
      <AdminCasesPanel initialData={initialData} />
    </main>
  );
}
