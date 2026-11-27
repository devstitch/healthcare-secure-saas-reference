"use client";

import { useEffect, useState } from "react";
import {
  verifyPrivacyAuditChain,
  type AuditChainStatus,
} from "@/client/api/healthcare";
import { cn } from "@/lib/utils";

type Props = {
  /** Injected for tests (H29-T3). */
  load?: () => Promise<AuditChainStatus>;
};

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Audit chain integrity widget for the privacy officer (H29 / HC-13).
 */
export function PrivacyChainStatus({ load = verifyPrivacyAuditChain }: Props) {
  const [status, setStatus] = useState<AuditChainStatus | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await load();
        if (!cancelled) setStatus(res);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (error) {
    return (
      <div
        className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        role="alert"
        data-testid="chain-status-failed"
      >
        Audit log verification failed — could not complete the check. Escalate before relying on
        recent events.
      </div>
    );
  }

  if (!status) {
    return (
      <div
        className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3 text-sm text-[var(--sf-muted)]"
        data-testid="chain-status-loading"
      >
        Checking audit log integrity…
      </div>
    );
  }

  if (!status.ok) {
    return (
      <div
        className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        role="alert"
        data-testid="chain-status-failed"
      >
        <p className="font-medium">Audit log verification failed</p>
        <p className="mt-1">
          Chain broken
          {status.verifiedUpTo
            ? ` after event ${status.verifiedUpTo.slice(0, 8)}…`
            : ""}
          {status.at ? ` (last good: ${formatWhen(status.at)})` : ""}. Do not trust later entries
          until investigated.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950",
      )}
      data-testid="chain-status-ok"
    >
      <p className="font-medium">Audit log verified</p>
      <p className="mt-1 text-emerald-900/80">
        Audit log verified up to
        {status.at ? ` ${formatWhen(status.at)}` : " the latest event"}
        {status.verifiedUpTo ? ` (${status.verifiedUpTo.slice(0, 8)}…)` : ""}.
      </p>
    </div>
  );
}
