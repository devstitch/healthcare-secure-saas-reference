"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ApiError,
  assignAdminCareTeam,
  listAdminCareTeam,
  listUsers,
  lookupAdminPatient,
  removeAdminCareTeam,
  setPatientLegalHold,
  type AdminPatientRef,
  type CareTeamAssignment,
} from "@/client/api";
import { StepUpDialog } from "@/components/auth/StepUpDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UserView } from "@/shared/types/dto";

type PendingStepUp =
  | {
      kind: "assign";
      input: { patientId: string; staffUserId: string; relation: string; endsAt?: string };
    }
  | { kind: "remove"; assignmentId: string }
  | { kind: "legal-hold"; hold: boolean; reason: string };

/**
 * Admin care-team + legal hold (H28 / HC-07). Patient ref is name + MRN only.
 */
export function AdminCareTeamPanel({ initialClinicians = [] }: { initialClinicians?: UserView[] }) {
  const [name, setName] = useState("");
  const [mrn, setMrn] = useState("");
  const [patient, setPatient] = useState<AdminPatientRef | null>(null);
  const [assignments, setAssignments] = useState<CareTeamAssignment[]>([]);
  const [clinicians, setClinicians] = useState<UserView[]>(initialClinicians);
  const [staffUserId, setStaffUserId] = useState("");
  const [relation, setRelation] = useState("PRIMARY");
  const [endsAt, setEndsAt] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingStepUp, setPendingStepUp] = useState<PendingStepUp | null>(null);

  const activeClinicians = useMemo(
    () => clinicians.filter((u) => u.role === "CLINICIAN" && u.isActive),
    [clinicians],
  );

  async function ensureClinicians() {
    if (clinicians.length) return;
    const res = await listUsers();
    setClinicians(res.items);
  }

  async function loadTeam(patientId: string) {
    const res = await listAdminCareTeam(patientId);
    setPatient(res.patient);
    setAssignments(res.assignments);
  }

  async function onLookup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const n = name.trim();
    const m = mrn.trim();
    if (!n || !m) {
      setError("Enter both legal name and exact MRN.");
      return;
    }
    setBusy(true);
    try {
      await ensureClinicians();
      // Exact name + MRN lookup; admin ref only — never DOB/contact (ADR-011, HC-07).
      const match = await lookupAdminPatient({ legalName: n, mrn: m });
      await loadTeam(match.id);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "No matching patient for that name and MRN."
          : "Could not look up that patient.",
      );
      setPatient(null);
      setAssignments([]);
    } finally {
      setBusy(false);
    }
  }

  async function applyAssign(input: PendingStepUp & { kind: "assign" }) {
    await assignAdminCareTeam(input.input);
    await loadTeam(input.input.patientId);
    setStaffUserId("");
    setRelation("PRIMARY");
    setEndsAt("");
  }

  async function applyRemove(assignmentId: string) {
    await removeAdminCareTeam(assignmentId);
    if (patient) await loadTeam(patient.id);
  }

  async function applyHold(hold: boolean, reason: string) {
    if (!patient) return;
    const res = await setPatientLegalHold(patient.id, { hold, reason });
    setPatient({ ...patient, legalHold: res.legalHold });
    setHoldReason("");
  }

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    if (!patient || !staffUserId) return;
    setError(null);
    setBusy(true);
    const input = {
      patientId: patient.id,
      staffUserId,
      relation: relation.trim() || "PRIMARY",
      ...(endsAt.trim() ? { endsAt: new Date(endsAt).toISOString() } : {}),
    };
    try {
      await applyAssign({ kind: "assign", input });
    } catch (err) {
      if (err instanceof ApiError && err.code === "STEP_UP_REQUIRED") {
        setPendingStepUp({ kind: "assign", input });
      } else {
        setError("Could not assign care team member.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(assignmentId: string) {
    setError(null);
    setBusy(true);
    try {
      await applyRemove(assignmentId);
    } catch (err) {
      if (err instanceof ApiError && err.code === "STEP_UP_REQUIRED") {
        setPendingStepUp({ kind: "remove", assignmentId });
      } else {
        setError("Could not remove assignment.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function onHold(hold: boolean) {
    const reason = holdReason.trim();
    if (reason.length < 10) {
      setError("Legal hold reason must be at least 10 characters.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await applyHold(hold, reason);
    } catch (err) {
      if (err instanceof ApiError && err.code === "STEP_UP_REQUIRED") {
        setPendingStepUp({ kind: "legal-hold", hold, reason });
      } else {
        setError("Could not update legal hold.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function onStepUpSuccess() {
    const pending = pendingStepUp;
    setPendingStepUp(null);
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      if (pending.kind === "assign") await applyAssign(pending);
      else if (pending.kind === "remove") await applyRemove(pending.assignmentId);
      else await applyHold(pending.hold, pending.reason);
    } catch {
      setError("Something went wrong after step-up.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 px-4 py-8 sm:px-6 lg:px-8" data-testid="admin-care-team-panel">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--sf-ink)]">Care team</h1>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          Look up a patient by legal name and exact MRN. Admin views never include date of birth,
          contact details, clinical content, or documents.
        </p>
      </div>

      {error ? (
        <Alert variant="destructive" data-testid="care-team-error">
          {error}
        </Alert>
      ) : null}

      <form
        onSubmit={onLookup}
        className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4"
        data-testid="admin-patient-lookup"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="admin-pt-name">Legal name</Label>
            <Input
              id="admin-pt-name"
              data-testid="admin-pt-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter legal name…"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-pt-mrn">MRN (exact)</Label>
            <Input
              id="admin-pt-mrn"
              data-testid="admin-pt-mrn"
              value={mrn}
              onChange={(e) => setMrn(e.target.value)}
              placeholder="Exact MRN…"
              autoComplete="off"
            />
          </div>
        </div>
        <Button type="submit" disabled={busy} data-testid="admin-pt-lookup">
          Look up
        </Button>
      </form>

      {patient ? (
        <section
          className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-white p-4"
          data-testid="admin-patient-ref"
        >
          <div>
            <h2 className="text-lg font-semibold text-[var(--sf-ink)]">Patient</h2>
            <p className="text-sm" data-testid="admin-patient-name">
              {patient.legalName}
            </p>
            <p
              className="text-sm [font-family:var(--font-home-mono),monospace]"
              data-testid="admin-patient-mrn"
            >
              {patient.mrn}
            </p>
            <p
              className="mt-1 text-xs text-[var(--sf-muted)]"
              data-testid="admin-legal-hold-status"
            >
              Legal hold: {patient.legalHold ? "On" : "Off"}
            </p>
          </div>

          <div className="space-y-2 border-t border-[var(--sf-border)] pt-3">
            <h3 className="text-sm font-semibold">Legal hold</h3>
            <Label htmlFor="hold-reason">Reason (≥ 10 characters)</Label>
            <textarea
              id="hold-reason"
              data-testid="legal-hold-reason"
              className="min-h-[72px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
              value={holdReason}
              onChange={(e) => setHoldReason(e.target.value)}
              placeholder="Reason for setting or releasing legal hold…"
              maxLength={500}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy || holdReason.trim().length < 10}
                data-testid="legal-hold-set"
                onClick={() => void onHold(true)}
              >
                Set hold
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || holdReason.trim().length < 10 || !patient.legalHold}
                data-testid="legal-hold-release"
                onClick={() => void onHold(false)}
              >
                Release hold
              </Button>
            </div>
          </div>

          <form
            onSubmit={onAssign}
            className="space-y-3 border-t border-[var(--sf-border)] pt-3"
            data-testid="care-team-assign-form"
          >
            <h3 className="text-sm font-semibold">Assign clinician</h3>
            <div className="space-y-1">
              <Label htmlFor="care-clinician">Clinician</Label>
              <select
                id="care-clinician"
                data-testid="care-clinician"
                className="h-10 w-full rounded-md border border-[var(--sf-border)] px-3 text-sm"
                value={staffUserId}
                onChange={(e) => setStaffUserId(e.target.value)}
              >
                <option value="">Select a clinician…</option>
                {activeClinicians.map((c) => (
                  <option key={c.id} value={c.id} data-testid="care-clinician-option">
                    {c.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="care-relation">Relation</Label>
              <Input
                id="care-relation"
                data-testid="care-relation"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="e.g. PRIMARY, COVERING…"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="care-ends">Optional end date</Label>
              <Input
                id="care-ends"
                type="datetime-local"
                data-testid="care-ends"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                placeholder="Assignment end date…"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={busy || !staffUserId}
              data-testid="care-assign"
            >
              Assign
            </Button>
          </form>

          <ul
            className="space-y-2 border-t border-[var(--sf-border)] pt-3"
            data-testid="care-assignments"
          >
            {assignments.length === 0 ? (
              <li className="text-sm text-[var(--sf-muted)]">No assignments.</li>
            ) : (
              assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  data-testid="care-assignment-row"
                  data-active={a.active ? "true" : "false"}
                >
                  <span>
                    {a.staffDisplayName} · {a.relation}
                    {a.active ? "" : " (inactive)"}
                  </span>
                  {a.active ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="care-remove"
                      disabled={busy}
                      onClick={() => void onRemove(a.id)}
                    >
                      Remove
                    </Button>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        </section>
      ) : null}

      <StepUpDialog
        open={!!pendingStepUp}
        onClose={() => setPendingStepUp(null)}
        onSuccess={() => void onStepUpSuccess()}
      />
    </div>
  );
}
