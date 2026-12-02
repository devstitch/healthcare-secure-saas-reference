"use client";

import Link from "next/link";
import { Stethoscope } from "lucide-react";
import {
  appointmentAllowedActions,
  type AppointmentView,
} from "@/client/api/healthcare";
import { AppointmentCancelButton } from "@/components/portal/AppointmentCancelButton";
import { visitTypeLabel } from "@/lib/appointment-actions";
import { cn } from "@/lib/utils";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(d);
}

function statusBadge(status: string): { label: string; className: string; dot: string } {
  switch (status) {
    case "SCHEDULED":
    case "REQUESTED":
      return {
        label: status === "REQUESTED" ? "Requested" : "Scheduled",
        className: "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]",
        dot: "bg-[#10B981]",
      };
    case "CHECKED_IN":
      return {
        label: "Checked In",
        className: "bg-[#EFF6FF] text-[#1D4ED8] ring-[#BFDBFE]",
        dot: "bg-[#3B82F6]",
      };
    case "COMPLETED":
      return {
        label: "Completed",
        className: "bg-[#F5F3FF] text-[#6D28D9] ring-[#DDD6FE]",
        dot: "bg-[#8B5CF6]",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        className: "bg-[#FFF7ED] text-[#C2410C] ring-[#FED7AA]",
        dot: "bg-[#F97316]",
      };
    case "NO_SHOW":
      return {
        label: "No-show",
        className: "bg-[#F5F3FF] text-[#6D28D9] ring-[#DDD6FE]",
        dot: "bg-[#8B5CF6]",
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        className: "bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]",
        dot: "bg-[#94A3B8]",
      };
  }
}

type Props = {
  items: AppointmentView[];
  emptyLabel?: string;
};

export function AppointmentList({ items, emptyLabel = "No appointments yet." }: Props) {
  if (items.length === 0) {
    return (
      <p
        className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white p-8 text-center text-sm text-[#64748B]"
        data-testid="appointments-empty"
      >
        {emptyLabel}
      </p>
    );
  }

  return (
    <ul className="space-y-3" data-testid="appointments-list">
      {items.map((item) => {
        const actions = appointmentAllowedActions(item.status);
        const badge = statusBadge(item.status);
        return (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E6EAF2] bg-white px-4 py-3.5 shadow-[0_8px_24px_-20px_rgba(15,23,42,0.3)] sm:flex-nowrap sm:gap-5 sm:px-5"
            data-testid="appointment-row"
            data-appointment-id={item.id}
          >
            <div className="w-[5.5rem] shrink-0">
              <Link
                href={`/portal/appointments/${item.id}`}
                className="block text-sm font-semibold text-black hover:underline"
              >
                {formatDate(item.scheduledAt)}
              </Link>
              <p className="mt-0.5 text-xs text-[#64748B]">{formatTime(item.scheduledAt)}</p>
            </div>

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
                <Stethoscope className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#0F172A]">
                  {visitTypeLabel(item.visitType)}
                </p>
                <p className="truncate text-xs text-[#64748B]">Your clinician</p>
              </div>
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-medium ring-1 ring-inset",
                badge.className,
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", badge.dot)} aria-hidden />
              {badge.label}
            </span>

            <div className="ml-auto flex shrink-0 items-center">
              {actions.includes("cancel") ? (
                <AppointmentCancelButton appointmentId={item.id} />
              ) : (
                <span className="invisible h-9 w-[4.5rem]" aria-hidden />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
