import type { ReactNode } from "react";
import { getSessionUser, requireRole } from "@/server/auth/get-session-user";
import { AppShell } from "@/components/layout/AppShell";

export default async function CustomerLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  requireRole(user, ["PATIENT"]);
  return <AppShell>{children}</AppShell>;
}
