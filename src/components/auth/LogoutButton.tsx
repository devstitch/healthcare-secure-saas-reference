"use client";

import { useState } from "react";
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
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" onClick={onClick} disabled={busy}>
      {busy ? "Signing out…" : "Sign out"}
    </Button>
  );
}
