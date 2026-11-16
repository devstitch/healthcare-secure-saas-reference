import type { ReactNode } from "react";
import { RequireRole } from "@/components/auth/RequireRole";
import { AppShell } from "@/components/layout/AppShell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole allowed={["ADMIN"]}>
      <AppShell>{children}</AppShell>
    </RequireRole>
  );
}
