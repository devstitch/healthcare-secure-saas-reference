import type { Metadata } from "next";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Users"),
};

export default function AdminUsersPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Users</h1>
      <AdminUsersPanel />
    </main>
  );
}
