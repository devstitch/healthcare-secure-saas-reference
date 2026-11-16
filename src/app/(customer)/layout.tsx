import type { ReactNode } from "react";
import { RequireRole } from "@/components/auth/RequireRole";
import { AppShell } from "@/components/layout/AppShell";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole allowed={["CUSTOMER"]}>
      <AppShell>{children}</AppShell>
    </RequireRole>
  );
}
