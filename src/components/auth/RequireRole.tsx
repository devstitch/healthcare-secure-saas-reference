"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { SessionRole } from "@/client/session";
import { useSession } from "@/components/providers/SessionProvider";
import { NotFoundView } from "@/components/errors/NotFoundView";
import { loginRedirectUrl } from "@/shared/security/safe-next-path";

type RequireRoleProps = {
  /** Roles allowed to see this area. */
  allowed: SessionRole[];
  children: ReactNode;
};

/**
 * Client-side area gate for usability / legacy tests.
 * Server layouts call getSessionUser + requireRole (F-02 / F-19).
 * Wrong role → same Not Found as a missing record (not a redirect home).
 */
export function RequireRole({ allowed, children }: RequireRoleProps) {
  const { status, user } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated" || !user) {
      const next =
        typeof window !== "undefined" ? window.location.pathname : null;
      router.replace(loginRedirectUrl({ next }));
    }
  }, [router, status, user]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-6" role="status">
        Loading…
      </div>
    );
  }

  if (status === "unauthenticated" || !user) {
    return null;
  }

  if (!allowed.includes(user.role)) {
    return <NotFoundView />;
  }

  return <>{children}</>;
}
