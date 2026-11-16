import type { ReactNode } from "react";
import { RequireRole } from "@/components/auth/RequireRole";
import { AppShell } from "@/components/layout/AppShell";

export default function TeamLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole allowed={["TEAM"]}>
      <AppShell>{children}</AppShell>
    </RequireRole>
  );
}
