"use client";

import { useState } from "react";
import { AuthTransitionOverlay } from "@/components/auth/AuthTransitionOverlay";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/providers/SessionProvider";

type LogoutButtonProps = {
  /** Injected for tests (H4-T5). */
  onAfterLogout?: () => void;
};

export function LogoutButton({ onAfterLogout }: LogoutButtonProps) {
  const { signOut } = useSession();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    setBusy(true);
    try {
      await signOut({ broadcast: true });
      onAfterLogout?.();
      // Keep overlay up until navigation unmounts.
    } catch {
      setBusy(false);
    }
  }

  return (
    <>
      <AuthTransitionOverlay open={busy} variant="signout" />
      <Button
        type="button"
        variant="outline"
        className="rounded-[4px] border-[var(--sf-border)] text-[var(--sf-ink)] hover:bg-[var(--sf-surface)]"
        onClick={() => void onClick()}
        disabled={busy}
      >
        {busy ? "Signing out…" : "Sign out"}
      </Button>
    </>
  );
}
