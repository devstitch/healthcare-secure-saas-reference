import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Users"),
};

export default function AdminUsersPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Users</h1>
      <p className="text-muted-foreground">User management arrives in H13.</p>
    </main>
  );
}
