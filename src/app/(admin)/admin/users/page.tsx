import type { Metadata } from "next";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { pageTitle } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listUsersForAdmin } from "@/server/queries";

export const metadata: Metadata = {
  title: pageTitle("Users"),
};

export default async function AdminUsersPage() {
  const user = await getSessionUser();
  const initialItems = await listUsersForAdmin(user, { requestId: "page" });

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Users</h1>
      <AdminUsersPanel initialItems={initialItems} />
    </main>
  );
}
