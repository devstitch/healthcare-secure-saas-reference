export type StatusTimelineEntry = {
  status: string;
  at: string;
};

/**
 * Customer timeline: status + date only.
 * Prefer API/mock `statusHistory` when present; otherwise show current status.
 * Never surfaces actor names or internal note bodies.
 */
export function statusTimelineFromCase(data: {
  status: string;
  statusHistory?: unknown;
}): StatusTimelineEntry[] {
  const raw = data.statusHistory;
  if (Array.isArray(raw) && raw.length > 0) {
    const entries: StatusTimelineEntry[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const status = typeof row.status === "string" ? row.status : typeof row.to === "string" ? row.to : null;
      const at =
        typeof row.at === "string"
          ? row.at
          : typeof row.createdAt === "string"
            ? row.createdAt
            : null;
      if (status && at) entries.push({ status, at });
    }
    if (entries.length > 0) return entries;
  }
  // No fabricated "now" timestamps when the API has no history (F-04 UI side).
  return [{ status: data.status, at: "" }];
}

/** Team message for INFO_REQUESTED — never from notes[]. */
export function infoRequestMessageFromCase(data: Record<string, unknown>): string | null {
  if (data.status !== "INFO_REQUESTED") return null;
  if (typeof data.infoRequestMessage === "string" && data.infoRequestMessage.trim()) {
    return data.infoRequestMessage.trim();
  }
  return "The SecureFlow team has requested more information.";
}

export function formatTimelineDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
