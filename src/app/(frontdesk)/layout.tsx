import type { ReactNode } from "react";
import { getSessionUser, requireRole } from "@/server/auth/get-session-user";
import { AppShell } from "@/components/layout/AppShell";

export default async function FrontDeskLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  requireRole(user, ["FRONT_DESK"]);
  return <AppShell>{children}</AppShell>;
}
