"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  MoreHorizontal,
  RefreshCw,
  UserX,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { ApiError } from "@/client/api";
import {
  createAppointment,
  transitionAppointment,
  updateAppointment,
  VISIT_TYPE_OPTIONS,
  type AppointmentView,
} from "@/client/api/healthcare";
import {
  deskAppointmentAllowedActions,
  deskCanReschedule,
  visitTypeLabel,
  type DeskAppointmentAction,
} from "@/lib/appointment-actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLink,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type DeskClinicianOption = { id: string; displayName: string };

type Props = {
  initialItems: AppointmentView[];
  clinicians: DeskClinicianOption[];
  /** Filter field values — empty shows placeholders. */
  initialFrom: string;
  initialTo: string;
  /** Resolved range used for the table heading (always set). */
  headingFrom: string;
  headingTo: string;
  initialClinicianId: string;
};

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(d);
}

function formatLongDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function formatHeadingRange(from: string, to: string): string {
  const today = new Date().toISOString().slice(0, 10);
  if (from === to) {
    if (from === today) return `Today — ${formatLongDate(from)}`;
    return formatLongDate(from);
  }
  return `${formatLongDate(from)} → ${formatLongDate(to)}`;
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

function actionLabel(action: DeskAppointmentAction): string {
  switch (action) {
    case "SCHEDULE":
      return "Confirm schedule";
    case "CHECK_IN":
      return "Check In";
    case "CANCEL":
      return "Cancel";
    case "NO_SHOW":
      return "No-show";
    default:
      return action;
  }
}

function statusBadge(status: string): { label: string; className: string; icon: ReactNode } {
  switch (status) {
    case "SCHEDULED":
      return {
        label: "SCHEDULED",
        className: "bg-[#E8F1FF] text-[#0C5FFC] ring-[#BFD6FF]",
        icon: <Calendar className="h-3.5 w-3.5" aria-hidden />,
      };
    case "CHECKED_IN":
      return {
        label: "CHECKED IN",
        className: "bg-[#E9F8EF] text-[#15803D] ring-[#BBF7D0]",
        icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />,
      };
    case "COMPLETED":
      return {
        label: "COMPLETED",
        className: "bg-[#E9F8EF] text-[#15803D] ring-[#BBF7D0]",
        icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />,
      };
    case "REQUESTED":
      return {
        label: "REQUESTED",
        className: "bg-[#FFF7E8] text-[#B45309] ring-[#FDE68A]",
        icon: <Clock className="h-3.5 w-3.5" aria-hidden />,
      };
    case "CANCELLED":
      return {
        label: "CANCELLED",
        className: "bg-[#F1F5F9] text-[#64748B] ring-[#E2E8F0]",
        icon: <XCircle className="h-3.5 w-3.5" aria-hidden />,
      };
    case "NO_SHOW":
      return {
        label: "NO-SHOW",
        className: "bg-[#F3E8FF] text-[#7E22CE] ring-[#E9D5FF]",
        icon: <UserX className="h-3.5 w-3.5" aria-hidden />,
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        className: "bg-[#F1F5F9] text-[#64748B] ring-[#E2E8F0]",
        icon: <Calendar className="h-3.5 w-3.5" aria-hidden />,
      };
  }
}

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function normalizeRange(from: string, to: string): { from: string; to: string } {
  if (from && to && from > to) return { from: to, to: from };
  return { from, to };
}

const iconBtnClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] transition-colors hover:bg-white hover:text-[#0C5FFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC] disabled:opacity-50";

const dateInputChromeClass =
  "relative pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:w-10 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0";

const fieldIconClass =
  "pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]";

/** Date field with placeholder support + calendar icon pinned to the right. */
function DateFilterInput({
  id,
  testId,
  value,
  onChange,
  placeholder,
  min,
  max,
  className,
}: {
  id: string;
  testId: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  min?: string;
  max?: string;
  className: string;
}) {
  const [focused, setFocused] = useState(false);
  const showDate = focused || Boolean(value);

  return (
    <div className="relative">
      <Input
        id={id}
        type={showDate ? "date" : "text"}
        data-testid={testId}
        value={value}
        placeholder={placeholder}
        min={min}
        max={max}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        className={cn(className, dateInputChromeClass)}
      />
      <Calendar className={fieldIconClass} aria-hidden />
    </div>
  );
}

/** Select with native arrow hidden and a centered chevron on the right. */
function SelectField({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { className: string }) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          className,
          "appearance-none pr-10",
          "bg-[length:0] bg-no-repeat",
        )}
      >
        {children}
      </select>
      <ChevronDown className={fieldIconClass} aria-hidden />
    </div>
  );
}

/** datetime-local with calendar icon pinned to the right. */
function DateTimeField({
  id,
  testId,
  value,
  onChange,
  className,
}: {
  id: string;
  testId: string;
  value: string;
  onChange: (next: string) => void;
  className: string;
}) {
  return (
    <div className="relative">
      <Input
        id={id}
        type="datetime-local"
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(className, dateInputChromeClass)}
      />
      <Calendar className={fieldIconClass} aria-hidden />
    </div>
  );
}

/**
 * Front-desk schedule with date-range filters, transitions + reschedule (H22).
 * Layout mirrors the desk schedule mock (filter card + appointment table).
 */
export function ScheduleBoard({
  initialItems,
  clinicians,
  initialFrom,
  initialTo,
  headingFrom,
  headingTo,
  initialClinicianId,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [fromDate, setFromDate] = useState(initialFrom);
  const [toDate, setToDate] = useState(initialTo);
  const [clinicianId, setClinicianId] = useState(initialClinicianId);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;

  useEffect(() => {
    setItems(initialItems);
    setPage(1);
  }, [initialItems]);

  useEffect(() => {
    setFromDate(initialFrom);
    setToDate(initialTo);
  }, [initialFrom, initialTo]);

  useEffect(() => {
    const firstScheduled = initialItems.find((i) => i.status === "SCHEDULED");
    setSelectedId(firstScheduled?.id ?? initialItems[0]?.id ?? null);
  }, [initialItems]);

  // 6 rows per page: entries 1–6 on page 1, 7th starts page 2, etc.
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  // Pagination UI from the first entry; next page appears once a 7th exists.
  const showPagination = items.length >= 1;

  useEffect(() => {
    if (page !== currentPage) setPage(currentPage);
  }, [page, currentPage]);

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, currentPage]);
  const pageStart = items.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, items.length);

  const [createOpen, setCreateOpen] = useState(false);
  const createOpenBtnRef = useRef<HTMLButtonElement>(null);
  const [headerActionsEl, setHeaderActionsEl] = useState<HTMLElement | null>(null);
  const [patientId, setPatientId] = useState("");
  const [createClinicianId, setCreateClinicianId] = useState(clinicians[0]?.id ?? "");
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [visitType, setVisitType] = useState<string>(VISIT_TYPE_OPTIONS[0]!.value);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setHeaderActionsEl(document.getElementById("desk-schedule-header-actions"));
  }, []);

  function closeCreateModal() {
    setCreateOpen(false);
    setPatientId("");
    setScheduledLocal("");
    setVisitType(VISIT_TYPE_OPTIONS[0]!.value);
    setCreateClinicianId(clinicians[0]?.id ?? "");
  }

  const createAppointmentButton = (
    <Button
      ref={createOpenBtnRef}
      type="button"
      variant="outline"
      data-testid="schedule-create-open"
      className="h-10 gap-2 rounded-[10px] border-[#E2E8F0] bg-white px-4 font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
      onClick={() => setCreateOpen(true)}
    >
      <CalendarPlus className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
      New Appointment
    </Button>
  );

  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleVersion, setRescheduleVersion] = useState(1);
  const [rescheduleAt, setRescheduleAt] = useState("");
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const clinicianName = useMemo(() => {
    const map = new Map(clinicians.map((c) => [c.id, c.displayName]));
    return (id: string) => map.get(id) ?? "Clinician";
  }, [clinicians]);

  function applyFilters(e: FormEvent) {
    e.preventDefault();
    const today = new Date().toISOString().slice(0, 10);
    const rawFrom = fromDate || today;
    const rawTo = toDate || rawFrom;
    const { from, to } = normalizeRange(rawFrom, rawTo);
    setFromDate(from);
    setToDate(to);
    const params = new URLSearchParams();
    params.set("from", from);
    params.set("to", to);
    if (clinicianId) params.set("clinicianId", clinicianId);
    router.push(`/desk/schedule?${params.toString()}`);
  }

  function upsert(row: AppointmentView) {
    setItems((prev) => {
      const next = prev.filter((i) => i.id !== row.id);
      next.push(row);
      next.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
      return next;
    });
  }

  async function runAction(appt: AppointmentView, action: DeskAppointmentAction) {
    setError(null);
    setBusyId(appt.id);
    try {
      const updated = await transitionAppointment(appt.id, { action });
      upsert(updated);
      router.refresh();
    } catch {
      setError("Could not update appointment status.");
    } finally {
      setBusyId(null);
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!patientId.trim() || !createClinicianId || !scheduledLocal) {
      setError("Patient, clinician, and time are required.");
      return;
    }
    setCreating(true);
    try {
      const created = await createAppointment({
        patientId: patientId.trim(),
        clinicianId: createClinicianId,
        scheduledAt: new Date(scheduledLocal).toISOString(),
        durationMin: 30,
        visitType,
      });
      upsert(created);
      closeCreateModal();
      router.refresh();
    } catch {
      setError("Could not create appointment. Check the patient id and try again.");
    } finally {
      setCreating(false);
    }
  }

  async function onReschedule(e: FormEvent) {
    e.preventDefault();
    if (!rescheduleId || !rescheduleAt) return;
    setRescheduleError(null);
    setBusyId(rescheduleId);
    try {
      const updated = await updateAppointment(rescheduleId, {
        version: rescheduleVersion,
        scheduledAt: new Date(rescheduleAt).toISOString(),
      });
      upsert(updated);
      setRescheduleId(null);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.code === "CONFLICT")) {
        setRescheduleError("This appointment changed elsewhere. Reload the latest version.");
      } else {
        setRescheduleError("Could not reschedule.");
      }
    } finally {
      setBusyId(null);
    }
  }

  const fieldClass =
    "h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

  return (
    <div className="space-y-5" data-testid="schedule-board">
      {headerActionsEl
        ? createPortal(createAppointmentButton, headerActionsEl)
        : null}

      {/* Filter card */}
      <form
        onSubmit={applyFilters}
        className="rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] sm:p-5"
        data-testid="schedule-filters"
      >
        <div className="flex flex-wrap items-end gap-3 xl:gap-4">
          <div
            className="flex flex-wrap items-end gap-2"
            role="group"
            aria-label="Date range"
            data-testid="schedule-range"
          >
            <div className="w-[12rem] space-y-1.5">
              <Label htmlFor="schedule-from" className="text-[0.75rem] font-medium text-[#64748B]">
                From
              </Label>
              <DateFilterInput
                id="schedule-from"
                testId="schedule-from"
                value={fromDate}
                max={toDate || undefined}
                onChange={setFromDate}
                placeholder="From"
                className={fieldClass}
              />
            </div>
            <span className="mb-2.5 hidden text-sm font-medium text-[#94A3B8] sm:inline" aria-hidden>
              to
            </span>
            <div className="w-[12rem] space-y-1.5">
              <Label htmlFor="schedule-to" className="text-[0.75rem] font-medium text-[#64748B]">
                To
              </Label>
              <DateFilterInput
                id="schedule-to"
                testId="schedule-to"
                value={toDate}
                min={fromDate || undefined}
                onChange={setToDate}
                placeholder="To"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="min-w-[13rem] flex-1 space-y-1.5 sm:max-w-[16rem] sm:flex-none">
            <Label htmlFor="schedule-clinician" className="text-[0.75rem] font-medium text-[#64748B]">
              Clinician
            </Label>
            <SelectField
              id="schedule-clinician"
              data-testid="schedule-clinician"
              className={fieldClass}
              value={clinicianId}
              onChange={(e) => setClinicianId(e.target.value)}
            >
              <option value="">All Clinicians</option>
              {clinicians.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName}
                </option>
              ))}
            </SelectField>
          </div>

          <Button
            type="submit"
            data-testid="schedule-apply-filters"
            className="h-10 gap-2 rounded-[10px] bg-[#0C5FFC] px-4 font-medium text-white hover:bg-[#0A54E0]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Apply
          </Button>
        </div>
      </form>

      <Dialog
        open={createOpen}
        title="Create appointment"
        onClose={closeCreateModal}
        returnFocusRef={createOpenBtnRef}
        size="lg"
        closeOnEscape={false}
      >
        <form
          onSubmit={onCreate}
          className="space-y-3"
          data-testid="schedule-create-form"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="create-patient-id">Patient id</Label>
              <Input
                id="create-patient-id"
                data-testid="create-patient-id"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                placeholder="Opaque patient UUID"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="create-clinician">Clinician</Label>
              <SelectField
                id="create-clinician"
                data-testid="create-clinician"
                className={fieldClass}
                value={createClinicianId}
                onChange={(e) => setCreateClinicianId(e.target.value)}
              >
                {clinicians.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label htmlFor="create-when">When (local)</Label>
              <DateTimeField
                id="create-when"
                testId="create-when"
                value={scheduledLocal}
                onChange={setScheduledLocal}
                className={fieldClass}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="create-visit-type">Visit type</Label>
              <SelectField
                id="create-visit-type"
                data-testid="create-visit-type"
                className={fieldClass}
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
              >
                {VISIT_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
          <Button type="submit" disabled={creating} data-testid="create-appointment-submit">
            {creating ? "Creating…" : "Create"}
          </Button>
        </form>
      </Dialog>

      {error ? (
        <Alert variant="destructive" data-testid="schedule-error">
          {error}
        </Alert>
      ) : null}

      {rescheduleId ? (
        <form
          onSubmit={onReschedule}
          className="space-y-3 rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-sm sm:p-5"
          data-testid="reschedule-form"
        >
          <h2 className="text-sm font-semibold">Reschedule</h2>
          {rescheduleError ? (
            <Alert variant="destructive" data-testid="reschedule-error">
              {rescheduleError}
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="reschedule-reload"
                  onClick={() => router.refresh()}
                >
                  Reload latest
                </Button>
              </div>
            </Alert>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="reschedule-when">New time</Label>
            <Input
              id="reschedule-when"
              type="datetime-local"
              data-testid="reschedule-when"
              value={rescheduleAt}
              onChange={(e) => setRescheduleAt(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" data-testid="reschedule-submit">
              Save time
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRescheduleId(null)}
              data-testid="reschedule-cancel"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {/* Appointments table card */}
      <section className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EAF2] px-5 py-4">
          <div className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-[#0F172A]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F1FF] text-[#0C5FFC]">
              <Calendar className="h-4 w-4" aria-hidden />
            </span>
            <span>{formatHeadingRange(headingFrom, headingTo)}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#F7F9FC] text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                <th className="px-5 py-3.5">Time</th>
                <th className="px-3 py-3.5">Patient</th>
                <th className="px-3 py-3.5">MRN</th>
                <th className="px-3 py-3.5">Clinician</th>
                <th className="px-3 py-3.5">Visit Type</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody data-testid="schedule-list">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-sm text-[#64748B]">
                    No appointments in this range.
                  </td>
                </tr>
              ) : (
                pageItems.map((appt) => {
                  const actions = deskAppointmentAllowedActions(appt.status);
                  const primary = actions.find((a) => a === "CHECK_IN" || a === "SCHEDULE");
                  const menuActions = actions.filter((a) => a !== primary);
                  const badge = statusBadge(appt.status);
                  const selected = selectedId === appt.id;

                  return (
                    <tr
                      key={appt.id}
                      data-testid="schedule-row"
                      data-status={appt.status}
                      onClick={() => setSelectedId(appt.id)}
                      className={cn(
                        "border-t border-[#EEF2F7] transition-colors",
                        selected
                          ? "bg-[#F0F5FF] shadow-[inset_4px_0_0_0_#0C5FFC]"
                          : "bg-white hover:bg-[#F8FAFC]",
                      )}
                    >
                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
                          {selected && appt.status === "SCHEDULED" ? (
                            <Check className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
                          ) : null}
                          {formatClock(appt.scheduledAt)}
                        </span>
                      </td>
                      <td className="px-3 py-4" data-phi>
                        <Link
                          href={`/desk/patients/${appt.patient.id}`}
                          className="inline-flex items-center gap-2.5 font-medium text-[#0F172A] hover:text-[#0C5FFC]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-semibold text-[#0C5FFC]">
                            {initialsFromName(appt.patient.legalName)}
                          </span>
                          {appt.patient.legalName}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-[#64748B]" data-phi>
                        {appt.patient.mrn}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-[#0F172A]">
                        {clinicianName(appt.clinicianId)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-[#0F172A]">
                        {visitTypeLabel(appt.visitType)}
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide ring-1 ring-inset",
                            badge.className,
                          )}
                        >
                          {badge.icon}
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div
                          className="flex items-center justify-end gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {primary ? (
                            <Button
                              type="button"
                              size="sm"
                              data-testid={`appt-action-${primary}`}
                              disabled={busyId === appt.id}
                              className="h-9 gap-1.5 rounded-[10px] bg-[#0C5FFC] px-3.5 font-medium text-white hover:bg-[#0A54E0]"
                              onClick={() => void runAction(appt, primary)}
                            >
                              <Check className="h-4 w-4" aria-hidden />
                              {actionLabel(primary)}
                            </Button>
                          ) : (
                            <Link
                              href={`/desk/patients/${appt.patient.id}`}
                              className={iconBtnClass}
                              aria-label="View patient"
                            >
                              <Eye className="h-4 w-4" aria-hidden />
                            </Link>
                          )}

                          {deskCanReschedule(appt.status) ? (
                            <button
                              type="button"
                              data-testid="appt-reschedule"
                              disabled={busyId === appt.id}
                              className={iconBtnClass}
                              aria-label="Reschedule"
                              onClick={() => {
                                setRescheduleId(appt.id);
                                setRescheduleVersion(appt.version);
                                setRescheduleAt(appt.scheduledAt.slice(0, 16));
                                setRescheduleError(null);
                              }}
                            >
                              <RefreshCw className="h-4 w-4" aria-hidden />
                            </button>
                          ) : null}

                          {/* Keep secondary action testids in DOM (menu content unmounts when closed). */}
                          {menuActions.map((action) => (
                            <button
                              key={action}
                              type="button"
                              data-testid={`appt-action-${action}`}
                              className="sr-only"
                              disabled={busyId === appt.id}
                              onClick={() => void runAction(appt, action)}
                            >
                              {actionLabel(action)}
                            </button>
                          ))}

                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label="More actions"
                              className={iconBtnClass}
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLink href={`/desk/patients/${appt.patient.id}`}>
                                View patient
                              </DropdownMenuLink>
                              {menuActions.map((action) => (
                                <DropdownMenuItem
                                  key={action}
                                  onClick={() => void runAction(appt, action)}
                                >
                                  {actionLabel(action)}
                                </DropdownMenuItem>
                              ))}
                              {deskCanReschedule(appt.status) ? (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setRescheduleId(appt.id);
                                    setRescheduleVersion(appt.version);
                                    setRescheduleAt(appt.scheduledAt.slice(0, 16));
                                    setRescheduleError(null);
                                  }}
                                >
                                  Reschedule
                                </DropdownMenuItem>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EAF2] px-5 py-3.5 text-sm text-[#64748B]">
          <p>
            {items.length === 0
              ? "Showing 0 appointments"
              : `Showing ${pageStart}–${pageEnd} of ${items.length} appointments`}
          </p>
          {showPagination ? (
            <div className="flex items-center gap-1.5" data-testid="schedule-pagination">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] disabled:text-[#94A3B8] disabled:opacity-60"
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Page ${n}`}
                  aria-current={currentPage === n ? "page" : undefined}
                  onClick={() => setPage(n)}
                  className={cn(
                    "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold",
                    currentPage === n
                      ? "bg-[#0C5FFC] text-white"
                      : "border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]",
                  )}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] disabled:text-[#94A3B8] disabled:opacity-60"
              >
                ›
              </button>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export { toDateInputValue };
