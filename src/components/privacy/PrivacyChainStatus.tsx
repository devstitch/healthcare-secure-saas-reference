"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, ShieldAlert } from "lucide-react";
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
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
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
        className="flex items-start gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-sm text-[#7F1D1D]"
        role="alert"
        data-testid="chain-status-failed"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          Audit log verification failed — could not complete the check. Escalate before relying on
          recent events.
        </p>
      </div>
    );
  }

  if (!status) {
    return (
      <div
        className="flex items-center gap-3 rounded-2xl border border-[#E6EAF2] bg-white px-4 py-3.5 text-sm text-[#64748B] shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
        data-testid="chain-status-loading"
      >
        <LoaderCircle className="h-4 w-4 animate-spin text-[#0C5FFC]" aria-hidden />
        Checking audit log integrity…
      </div>
    );
  }

  if (!status.ok) {
    return (
      <div
        className="flex items-start gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-sm text-[#7F1D1D]"
        role="alert"
        data-testid="chain-status-failed"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">Audit log verification failed</p>
          <p className="mt-1">
            Chain broken
            {status.verifiedUpTo
              ? ` after event ${status.verifiedUpTo.slice(0, 8)}…`
              : ""}
            {status.at ? ` (last good: ${formatWhen(status.at)})` : ""}. Do not trust later entries
            until investigated.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3.5 text-sm text-[#064E3B]",
      )}
      data-testid="chain-status-ok"
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" aria-hidden />
      <div>
        <p className="font-semibold">Audit log verified</p>
        <p className="mt-1 text-[#047857]/90">
          Audit log verified up to
          {status.at ? ` ${formatWhen(status.at)}` : " the latest event"}
          {status.verifiedUpTo ? ` (${status.verifiedUpTo.slice(0, 8)}…)` : ""}.
        </p>
      </div>
    </div>
  );
}
