"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type DeskClinicianOption = { id: string; displayName: string };

type Props = {
  initialItems: AppointmentView[];
  clinicians: DeskClinicianOption[];
  initialDate: string;
  initialClinicianId: string;
  initialRange: "day" | "week";
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

function actionLabel(action: DeskAppointmentAction): string {
  switch (action) {
    case "SCHEDULE":
      return "Confirm schedule";
    case "CHECK_IN":
      return "Check in";
    case "CANCEL":
      return "Cancel";
    case "NO_SHOW":
      return "No-show";
    default:
      return action;
  }
}

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Front-desk day/week schedule with transitions + reschedule (H22).
 */
export function ScheduleBoard({
  initialItems,
  clinicians,
  initialDate,
  initialClinicianId,
  initialRange,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [range, setRange] = useState<"day" | "week">(initialRange);
  const [date, setDate] = useState(initialDate);
  const [clinicianId, setClinicianId] = useState(initialClinicianId);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const [createOpen, setCreateOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [createClinicianId, setCreateClinicianId] = useState(
    clinicians[0]?.id ?? "",
  );
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [visitType, setVisitType] = useState<string>(VISIT_TYPE_OPTIONS[0]!.value);
  const [creating, setCreating] = useState(false);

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
    const params = new URLSearchParams();
    params.set("range", range);
    params.set("date", date);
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
      setCreateOpen(false);
      setPatientId("");
      setScheduledLocal("");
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

  return (
    <div className="space-y-6" data-testid="schedule-board">
      <form
        onSubmit={applyFilters}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--sf-border)] bg-white p-4"
        data-testid="schedule-filters"
      >
        <div className="space-y-1">
          <Label htmlFor="schedule-range">Range</Label>
          <select
            id="schedule-range"
            data-testid="schedule-range"
            className="h-10 rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
            value={range}
            onChange={(e) => setRange(e.target.value as "day" | "week")}
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="schedule-date">Date</Label>
          <Input
            id="schedule-date"
            type="date"
            data-testid="schedule-date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="schedule-clinician">Clinician</Label>
          <select
            id="schedule-clinician"
            data-testid="schedule-clinician"
            className="h-10 min-w-[10rem] rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
            value={clinicianId}
            onChange={(e) => setClinicianId(e.target.value)}
          >
            <option value="">All</option>
            {clinicians.map((c) => (
              <option key={c.id} value={c.id}>
                {c.displayName}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" data-testid="schedule-apply-filters">
          Apply
        </Button>
        <Button
          type="button"
          variant="outline"
          data-testid="schedule-create-open"
          onClick={() => setCreateOpen((v) => !v)}
        >
          {createOpen ? "Hide create" : "New appointment"}
        </Button>
      </form>

      {createOpen ? (
        <form
          onSubmit={onCreate}
          className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4"
          data-testid="schedule-create-form"
        >
          <h2 className="text-sm font-semibold">Create appointment</h2>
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
              <select
                id="create-clinician"
                data-testid="create-clinician"
                className="h-10 w-full rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
                value={createClinicianId}
                onChange={(e) => setCreateClinicianId(e.target.value)}
              >
                {clinicians.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="create-when">When (local)</Label>
              <Input
                id="create-when"
                type="datetime-local"
                data-testid="create-when"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="create-visit-type">Visit type</Label>
              <select
                id="create-visit-type"
                data-testid="create-visit-type"
                className="h-10 w-full rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
              >
                {VISIT_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button type="submit" disabled={creating} data-testid="create-appointment-submit">
            {creating ? "Creating…" : "Create"}
          </Button>
        </form>
      ) : null}

      {error ? (
        <Alert variant="destructive" data-testid="schedule-error">
          {error}
        </Alert>
      ) : null}

      {rescheduleId ? (
        <form
          onSubmit={onReschedule}
          className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4"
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

      <ul className="space-y-3" data-testid="schedule-list">
        {items.length === 0 ? (
          <li className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]">
            No appointments in this range.
          </li>
        ) : (
          items.map((appt) => {
            const actions = deskAppointmentAllowedActions(appt.status);
            return (
              <li
                key={appt.id}
                className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3"
                data-testid="schedule-row"
                data-status={appt.status}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-sm">
                    <p className="font-medium text-[var(--sf-ink)]">{formatTime(appt.scheduledAt)}</p>
                    <p className="mt-1 text-[var(--sf-ink)]">
                      <Link
                        href={`/desk/patients/${appt.patient.id}`}
                        className="text-[var(--sf-blue)] hover:underline"
                      >
                        {appt.patient.legalName}
                      </Link>
                      <span className="text-[var(--sf-muted)]">
                        {" "}
                        · {appt.patient.mrn} · {clinicianName(appt.clinicianId)}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--sf-muted)]">
                      {appt.status.replaceAll("_", " ")} · {visitTypeLabel(appt.visitType)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {deskCanReschedule(appt.status) ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-testid="appt-reschedule"
                        disabled={busyId === appt.id}
                        onClick={() => {
                          setRescheduleId(appt.id);
                          setRescheduleVersion(appt.version);
                          setRescheduleAt(appt.scheduledAt.slice(0, 16));
                          setRescheduleError(null);
                        }}
                      >
                        Reschedule
                      </Button>
                    ) : null}
                    {actions.map((action) => (
                      <Button
                        key={action}
                        type="button"
                        variant={action === "CANCEL" || action === "NO_SHOW" ? "outline" : "default"}
                        size="sm"
                        data-testid={`appt-action-${action}`}
                        disabled={busyId === appt.id}
                        onClick={() => void runAction(appt, action)}
                      >
                        {actionLabel(action)}
                      </Button>
                    ))}
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}

export { toDateInputValue };
