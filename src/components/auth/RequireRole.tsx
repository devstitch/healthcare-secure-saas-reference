"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { homeForRole, type SessionRole } from "@/client/session";
import { useSession } from "@/components/providers/SessionProvider";

type RequireRoleProps = {
  /** Roles allowed to see this area. */
  allowed: SessionRole[];
  children: ReactNode;
};

/**
 * Client-side area gate for usability.
 * API enforces access; this is UX only.
 */
export function RequireRole({ allowed, children }: RequireRoleProps) {
  // API enforces access; this is UX only.
  const { status, user } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated" || !user) {
      router.replace("/login");
      return;
    }
    if (!allowed.includes(user.role)) {
      router.replace(homeForRole(user.role));
    }
  }, [allowed, router, status, user]);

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
    // Do not paint protected UI before redirect (H5-T2).
    return null;
  }

  return <>{children}</>;
}
