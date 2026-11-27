"use client";

import Link from "next/link";
import {
  appointmentAllowedActions,
  type AppointmentView,
} from "@/client/api/healthcare";
import { AppointmentCancelButton } from "@/components/portal/AppointmentCancelButton";

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

type Props = {
  items: AppointmentView[];
  emptyLabel?: string;
};

export function AppointmentList({ items, emptyLabel = "No appointments yet." }: Props) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-8 text-center text-sm text-[var(--sf-muted)]" data-testid="appointments-empty">
        {emptyLabel}
      </p>
    );
  }

  return (
    <ul className="space-y-3" data-testid="appointments-list">
      {items.map((item) => {
        const actions = appointmentAllowedActions(item.status);
        return (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3"
            data-testid="appointment-row"
            data-appointment-id={item.id}
          >
            <div className="min-w-0">
              <Link
                href={`/portal/appointments/${item.id}`}
                className="text-sm font-medium text-[var(--sf-blue)] hover:underline"
              >
                {formatWhen(item.scheduledAt)}
              </Link>
              <p className="mt-0.5 text-xs text-[var(--sf-muted)]">
                {item.visitType ?? "Visit"} · {item.status.replaceAll("_", " ")}
              </p>
            </div>
            {actions.includes("cancel") ? (
              <AppointmentCancelButton appointmentId={item.id} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
