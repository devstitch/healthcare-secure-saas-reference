"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export type EmergencyGrantInfo = {
  expiresAt: string;
  reason: string;
};

type Props = {
  emergency: false | EmergencyGrantInfo;
};

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/**
 * Persistent emergency-access banner with countdown (H27 / HC-09).
 * On expiry → router.refresh() so the chart page becomes Not Found.
 */
export function EmergencyAccessBanner({ emergency }: Props) {
  const router = useRouter();
  const [remainingMs, setRemainingMs] = useState(() => {
    if (!emergency) return 0;
    return new Date(emergency.expiresAt).getTime() - Date.now();
  });

  useEffect(() => {
    if (!emergency) return;
    const expires = new Date(emergency.expiresAt).getTime();
    const tick = () => {
      const left = expires - Date.now();
      setRemainingMs(left);
      if (left <= 0) {
        router.refresh();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [emergency, router]);

  if (!emergency) return null;

  const expired = remainingMs <= 0;

  return (
    <div
      role="status"
      data-testid="emergency-banner"
      data-expired={expired ? "true" : "false"}
      className="rounded-2xl border border-[#FECACA] bg-[#B91C1C] px-4 py-3.5 text-sm text-white shadow-[0_12px_36px_-24px_rgba(185,28,28,0.55)]"
    >
      {expired ? (
        <span>Emergency access ended. Refreshing…</span>
      ) : (
        <span>
          Emergency access — ends in{" "}
          <span data-testid="emergency-countdown" className="font-semibold tabular-nums">
            {formatCountdown(remainingMs)}
          </span>
          {" — reason: "}
          <span className="whitespace-pre-wrap" data-testid="emergency-reason">
            {emergency.reason}
          </span>
        </span>
      )}
    </div>
  );
}
