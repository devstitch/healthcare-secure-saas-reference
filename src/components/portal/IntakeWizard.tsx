"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ApiError } from "@/client/api";
import {
  submitIntake,
  updateIntake,
  type PatientIntakeView,
} from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { coerceClinicalPayload } from "@/lib/clinical-payload";
import { ClinicalPayload, type ClinicalPayloadInput } from "@/shared/schemas";

export const INTAKE_AUTOSAVE_MS = 2000;

export type IntakeVersionSummary = {
  id: string;
  versionNo: number;
  status: string;
  submittedAt: string | null;
};

const STEPS = [
  { id: "reason", label: "Reason" },
  { id: "symptoms", label: "Symptoms" },
  { id: "medications", label: "Medications" },
  { id: "allergies", label: "Allergies" },
  { id: "history", label: "History" },
  { id: "review", label: "Review" },
] as const;

type StepId = (typeof STEPS)[number]["id"];

type Props = {
  initial: PatientIntakeView;
  versions: IntakeVersionSummary[];
};

type FieldErrors = Record<string, string>;

function issueMessage(issue: string): string {
  if (issue === "too_small" || issue.includes("min")) return "Required — enter at least one character.";
  if (issue === "too_big" || issue.includes("max")) return "Too long — shorten this field.";
  if (issue === "control_characters") return "Remove special control characters.";
  return "Check this field and try again.";
}

function mapZodToFields(err: { issues: Array<{ path: (string | number)[]; message: string; code: string }> }): FieldErrors {
  const entries: Array<[string, string]> = [];
  for (const issue of err.issues) {
    const path = issue.path.map(String).join(".") || "form";
    entries.push([path, issueMessage(issue.message || issue.code)]);
  }
  return Object.fromEntries(entries);
}

function validateStep(step: StepId, clinical: ClinicalPayloadInput): FieldErrors {
  if (step === "review") {
    const parsed = ClinicalPayload.safeParse(clinical);
    return parsed.success ? {} : mapZodToFields(parsed.error);
  }
  if (step === "reason") {
    const parsed = ClinicalPayload.pick({ reasonForVisit: true }).safeParse({
      reasonForVisit: clinical.reasonForVisit,
    });
    return parsed.success ? {} : mapZodToFields(parsed.error);
  }
  if (step === "symptoms") {
    const parsed = ClinicalPayload.pick({ symptoms: true }).safeParse({
      symptoms: clinical.symptoms,
    });
    return parsed.success ? {} : mapZodToFields(parsed.error);
  }
  if (step === "medications") {
    const parsed = ClinicalPayload.pick({ medications: true }).safeParse({
      medications: clinical.medications,
    });
    return parsed.success ? {} : mapZodToFields(parsed.error);
  }
  if (step === "allergies") {
    const parsed = ClinicalPayload.pick({ allergies: true }).safeParse({
      allergies: clinical.allergies,
    });
    return parsed.success ? {} : mapZodToFields(parsed.error);
  }
  const parsed = ClinicalPayload.pick({ history: true }).safeParse({
    history: clinical.history,
  });
  return parsed.success ? {} : mapZodToFields(parsed.error);
}

function formatSubmittedAt(iso: string | null): string {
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
 * Multi-step patient intake with debounced DRAFT autosave (H19).
 * Never writes clinical content to browser storage.
 */
export function IntakeWizard({ initial, versions }: Props) {
  const router = useRouter();
  const [intakeId, setIntakeId] = useState(initial.id);
  const [status, setStatus] = useState(initial.status);
  const [versionNo, setVersionNo] = useState(initial.versionNo);
  const [submittedAt, setSubmittedAt] = useState(initial.submittedAt);
  const [clinical, setClinical] = useState<ClinicalPayloadInput>(() => {
    const c = coerceClinicalPayload(initial.clinical);
    // Placeholder from ensure-draft should not count as a filled reason.
    if (c.reasonForVisit === "Pending") return { ...c, reasonForVisit: "" };
    return c;
  });
  const [stepIndex, setStepIndex] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [dirty, setDirty] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [symptomDraft, setSymptomDraft] = useState("");
  const [allergyDraft, setAllergyDraft] = useState("");
  const [medName, setMedName] = useState("");
  const [medDose, setMedDose] = useState("");
  const [medFreq, setMedFreq] = useState("");

  const clinicalRef = useRef(clinical);
  const dirtyRef = useRef(false);
  const statusRef = useRef(status);
  const intakeIdRef = useRef(intakeId);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);

  clinicalRef.current = clinical;
  dirtyRef.current = dirty;
  statusRef.current = status;
  intakeIdRef.current = intakeId;

  const readOnly = status !== "DRAFT";
  const step = STEPS.find((_, i) => i === stepIndex) ?? STEPS[0]!;

  const persist = useCallback(async (): Promise<boolean> => {
    if (statusRef.current !== "DRAFT") return false;
    const payload = ClinicalPayload.safeParse(clinicalRef.current);
    if (!payload.success) {
      setFieldErrors(mapZodToFields(payload.error));
      setSaveState("error");
      return false;
    }
    if (savingRef.current) return false;
    savingRef.current = true;
    setSaveState("saving");
    setError(null);
    try {
      const updated = await updateIntake(intakeIdRef.current, payload.data);
      setIntakeId(updated.id);
      setStatus(updated.status);
      setVersionNo(updated.versionNo);
      setClinical(coerceClinicalPayload(updated.clinical));
      setDirty(false);
      dirtyRef.current = false;
      setSaveState("saved");
      setFieldErrors({});
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED" && err.fields?.length) {
        const mapped: FieldErrors = {};
        for (const f of err.fields) {
          mapped[f.path] = issueMessage(f.issue);
        }
        setFieldErrors(mapped);
        setError("Some fields need attention before saving.");
      } else if (err instanceof ApiError && err.code === "INVALID_TRANSITION") {
        setError("This intake can no longer be edited.");
        setStatus("SUBMITTED");
      } else {
        setError("Could not save draft. Try again.");
      }
      setSaveState("error");
      return false;
    } finally {
      savingRef.current = false;
    }
  }, []);

  const scheduleAutosave = useCallback(() => {
    if (statusRef.current !== "DRAFT") return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void persist();
    }, INTAKE_AUTOSAVE_MS);
  }, [persist]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!dirty || readOnly) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, readOnly]);

  function patchClinical(next: ClinicalPayloadInput) {
    if (readOnly) return;
    setClinical(next);
    setDirty(true);
    dirtyRef.current = true;
    setSaveState("idle");
    scheduleAutosave();
  }

  function goNext() {
    const errors = validateStep(step.id, clinical);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  }

  function goBack() {
    setFieldErrors({});
    setStepIndex((i) => Math.max(i - 1, 0));
  }

  async function onSubmitConfirm(e: FormEvent) {
    e.preventDefault();
    if (readOnly || !confirmSubmit) return;
    const errors = validateStep("review", clinical);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("Fix the highlighted fields before submitting.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (dirtyRef.current) {
        const ok = await persist();
        if (!ok) {
          setSubmitting(false);
          return;
        }
      }
      const result = await submitIntake(intakeIdRef.current);
      setStatus(result.status);
      setSubmittedAt(new Date().toISOString());
      setDirty(false);
      setConfirmSubmit(false);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED" && err.fields?.length) {
        const mapped: FieldErrors = {};
        for (const f of err.fields) {
          mapped[f.path] = issueMessage(f.issue);
        }
        setFieldErrors(mapped);
        setError("Some fields need attention before submitting.");
      } else {
        setError("Could not submit intake. Try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="intake-wizard" data-intake-status={status}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-[var(--sf-muted)]">
          Version {versionNo}
          {submittedAt ? ` · Submitted ${formatSubmittedAt(submittedAt)}` : null}
          {readOnly ? " · Locked" : null}
        </p>
        {!readOnly ? (
          <p className="text-xs text-[var(--sf-muted)]" data-testid="intake-save-state" aria-live="polite">
            {saveState === "saving"
              ? "Saving…"
              : saveState === "saved"
                ? "Draft saved"
                : dirty
                  ? "Unsaved changes"
                  : "All changes saved"}
          </p>
        ) : null}
      </div>

      {!readOnly ? (
        <ol className="flex flex-wrap gap-2" aria-label="Intake steps">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className={`rounded-md px-2.5 py-1 text-xs ${
                  i === stepIndex
                    ? "bg-[var(--sf-ink)] text-white"
                    : "bg-[var(--sf-border)]/40 text-[var(--sf-muted)]"
                }`}
                data-testid={`intake-step-${s.id}`}
                data-active={i === stepIndex ? "true" : "false"}
                onClick={() => {
                  if (i <= stepIndex) {
                    setFieldErrors({});
                    setStepIndex(i);
                  }
                }}
              >
                {i + 1}. {s.label}
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      {error ? (
        <Alert variant="destructive" data-testid="intake-error">
          {error}
        </Alert>
      ) : null}

      {readOnly ? (
        <SubmittedView clinical={clinical} versions={versions} versionNo={versionNo} submittedAt={submittedAt} />
      ) : (
        <div className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-white p-4" data-phi>
          {step.id === "reason" ? (
            <div className="space-y-2">
              <Label htmlFor="intake-reason">Reason for visit</Label>
              <textarea
                id="intake-reason"
                data-testid="intake-reason"
                className="min-h-[120px] w-full rounded-md border border-[var(--sf-border)] bg-white px-3 py-2 text-sm text-[var(--sf-ink)]"
                value={clinical.reasonForVisit}
                placeholder="Describe why you are visiting"
                onChange={(e) =>
                  patchClinical({ ...clinical, reasonForVisit: e.target.value })
                }
                aria-invalid={Boolean(fieldErrors.reasonForVisit)}
              />
              {fieldErrors.reasonForVisit ? (
                <p className="text-xs text-red-700" data-testid="field-error-reasonForVisit">
                  {fieldErrors.reasonForVisit}
                </p>
              ) : null}
            </div>
          ) : null}

          {step.id === "symptoms" ? (
            <ListEditor
              label="Symptoms"
              testId="intake-symptoms"
              items={clinical.symptoms}
              draft={symptomDraft}
              onDraftChange={setSymptomDraft}
              fieldError={fieldErrors.symptoms}
              onAdd={() => {
                const v = symptomDraft.trim();
                if (!v) return;
                patchClinical({ ...clinical, symptoms: [...clinical.symptoms, v].slice(0, 50) });
                setSymptomDraft("");
              }}
              onRemove={(idx) =>
                patchClinical({
                  ...clinical,
                  symptoms: clinical.symptoms.filter((_, i) => i !== idx),
                })
              }
            />
          ) : null}

          {step.id === "medications" ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[var(--sf-ink)]">Medications</p>
              <ul className="space-y-2" data-testid="intake-medications">
                {clinical.medications.length === 0 ? (
                  <li className="text-sm text-[var(--sf-muted)]">None listed</li>
                ) : (
                  clinical.medications.map((m, idx) => (
                    <li
                      key={`${m.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
                    >
                      <span>
                        {m.name} · {m.dose} · {m.frequency}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-testid={`med-remove-${idx}`}
                        onClick={() =>
                          patchClinical({
                            ...clinical,
                            medications: clinical.medications.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        Remove
                      </Button>
                    </li>
                  ))
                )}
              </ul>
              <div className="grid gap-2 sm:grid-cols-3">
                <div>
                  <Label htmlFor="med-name">Name</Label>
                  <Input
                    id="med-name"
                    data-testid="med-name"
                    value={medName}
                    onChange={(e) => setMedName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="med-dose">Dose</Label>
                  <Input
                    id="med-dose"
                    data-testid="med-dose"
                    value={medDose}
                    onChange={(e) => setMedDose(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="med-freq">Frequency</Label>
                  <Input
                    id="med-freq"
                    data-testid="med-freq"
                    value={medFreq}
                    onChange={(e) => setMedFreq(e.target.value)}
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                data-testid="med-add"
                onClick={() => {
                  const name = medName.trim();
                  const dose = medDose.trim();
                  const frequency = medFreq.trim();
                  if (!name || !dose || !frequency) return;
                  patchClinical({
                    ...clinical,
                    medications: [...clinical.medications, { name, dose, frequency }].slice(0, 50),
                  });
                  setMedName("");
                  setMedDose("");
                  setMedFreq("");
                }}
              >
                Add medication
              </Button>
              {fieldErrors.medications || fieldErrors["medications.0.name"] ? (
                <p className="text-xs text-red-700" data-testid="field-error-medications">
                  {fieldErrors.medications || fieldErrors["medications.0.name"]}
                </p>
              ) : null}
            </div>
          ) : null}

          {step.id === "allergies" ? (
            <ListEditor
              label="Allergies"
              testId="intake-allergies"
              items={clinical.allergies}
              draft={allergyDraft}
              onDraftChange={setAllergyDraft}
              fieldError={fieldErrors.allergies}
              onAdd={() => {
                const v = allergyDraft.trim();
                if (!v) return;
                patchClinical({ ...clinical, allergies: [...clinical.allergies, v].slice(0, 50) });
                setAllergyDraft("");
              }}
              onRemove={(idx) =>
                patchClinical({
                  ...clinical,
                  allergies: clinical.allergies.filter((_, i) => i !== idx),
                })
              }
            />
          ) : null}

          {step.id === "history" ? (
            <div className="space-y-2">
              <Label htmlFor="intake-history">Relevant history</Label>
              <textarea
                id="intake-history"
                data-testid="intake-history"
                className="min-h-[120px] w-full rounded-md border border-[var(--sf-border)] bg-white px-3 py-2 text-sm text-[var(--sf-ink)]"
                value={clinical.history}
                onChange={(e) => patchClinical({ ...clinical, history: e.target.value })}
                aria-invalid={Boolean(fieldErrors.history)}
              />
              {fieldErrors.history ? (
                <p className="text-xs text-red-700" data-testid="field-error-history">
                  {fieldErrors.history}
                </p>
              ) : null}
            </div>
          ) : null}

          {step.id === "review" ? (
            <form className="space-y-4" onSubmit={onSubmitConfirm} data-testid="intake-review">
              <ReviewSummary clinical={clinical} />
              <label className="flex items-start gap-2 text-sm text-[var(--sf-ink)]">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={confirmSubmit}
                  onChange={(e) => setConfirmSubmit(e.target.checked)}
                  data-testid="intake-confirm-submit"
                />
                <span>
                  You can&apos;t edit after submitting; your care team can add corrections.
                </span>
              </label>
              <Button
                type="submit"
                disabled={!confirmSubmit || submitting}
                data-testid="intake-submit"
              >
                {submitting ? "Submitting…" : "Submit intake"}
              </Button>
            </form>
          ) : null}

          {step.id !== "review" ? (
            <div className="flex justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={stepIndex === 0}
                onClick={goBack}
                data-testid="intake-back"
              >
                Back
              </Button>
              <Button type="button" onClick={goNext} data-testid="intake-next">
                Continue
              </Button>
            </div>
          ) : (
            <div className="pt-2">
              <Button type="button" variant="outline" onClick={goBack} data-testid="intake-back">
                Back
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ListEditor(props: {
  label: string;
  testId: string;
  items: string[];
  draft: string;
  onDraftChange: (v: string) => void;
  onAdd: () => void;
  onRemove: (idx: number) => void;
  fieldError?: string;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-[var(--sf-ink)]">{props.label}</p>
      <ul className="space-y-2" data-testid={props.testId}>
        {props.items.length === 0 ? (
          <li className="text-sm text-[var(--sf-muted)]">None listed</li>
        ) : (
          props.items.map((item, idx) => (
            <li
              key={`${item}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
            >
              <span>{item}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => props.onRemove(idx)}
                data-testid={`${props.testId}-remove-${idx}`}
              >
                Remove
              </Button>
            </li>
          ))
        )}
      </ul>
      <div className="flex gap-2">
        <Input
          value={props.draft}
          onChange={(e) => props.onDraftChange(e.target.value)}
          placeholder={`Add ${props.label.toLowerCase()}`}
          data-testid={`${props.testId}-draft`}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              props.onAdd();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={props.onAdd} data-testid={`${props.testId}-add`}>
          Add
        </Button>
      </div>
      {props.fieldError ? (
        <p className="text-xs text-red-700" data-testid={`field-error-${props.testId}`}>
          {props.fieldError}
        </p>
      ) : null}
    </div>
  );
}

function ReviewSummary({ clinical }: { clinical: ClinicalPayloadInput }) {
  return (
    <dl className="space-y-3 text-sm" data-testid="intake-review-summary">
      <div>
        <dt className="text-[var(--sf-muted)]">Reason</dt>
        <dd className="font-medium text-[var(--sf-ink)]">{clinical.reasonForVisit}</dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">Symptoms</dt>
        <dd className="font-medium text-[var(--sf-ink)]">
          {clinical.symptoms.length ? clinical.symptoms.join(", ") : "None"}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">Medications</dt>
        <dd className="font-medium text-[var(--sf-ink)]">
          {clinical.medications.length
            ? clinical.medications.map((m) => `${m.name} (${m.dose}, ${m.frequency})`).join("; ")
            : "None"}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">Allergies</dt>
        <dd className="font-medium text-[var(--sf-ink)]">
          {clinical.allergies.length ? clinical.allergies.join(", ") : "None"}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">History</dt>
        <dd className="font-medium text-[var(--sf-ink)]">{clinical.history || "None"}</dd>
      </div>
    </dl>
  );
}

function SubmittedView(props: {
  clinical: ClinicalPayloadInput;
  versions: IntakeVersionSummary[];
  versionNo: number;
  submittedAt: string | null;
}) {
  return (
    <div className="space-y-4" data-testid="intake-submitted" data-phi>
      <Alert data-testid="intake-locked-banner">
        This intake is submitted and locked. Your care team can add corrections as a new version.
      </Alert>
      <div className="rounded-xl border border-[var(--sf-border)] bg-white p-4">
        <p className="text-xs text-[var(--sf-muted)]">
          Version {props.versionNo} · Submitted {formatSubmittedAt(props.submittedAt)}
        </p>
        <div className="mt-3">
          <ReviewSummary clinical={props.clinical} />
        </div>
        <fieldset disabled className="pointer-events-none mt-4 opacity-60" aria-hidden>
          <textarea
            readOnly
            data-testid="intake-reason"
            className="min-h-[80px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
            value={props.clinical.reasonForVisit}
          />
        </fieldset>
      </div>
      {props.versions.length > 1 ? (
        <div className="rounded-xl border border-[var(--sf-border)] bg-white p-4" data-testid="intake-version-history">
          <h2 className="text-sm font-semibold text-[var(--sf-ink)]">Version history</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {props.versions.map((v) => (
              <li key={v.id} className="text-[var(--sf-muted)]">
                Version {v.versionNo} · {v.status.replaceAll("_", " ")}
                {v.submittedAt ? ` · ${formatSubmittedAt(v.submittedAt)}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
