"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ApiError,
  createCase,
  updateCase,
  type CaseView,
} from "@/client/api";
import {
  clientHintsFromZod,
  fieldErrorsFromApi,
} from "@/components/cases/case-field-errors";
import {
  sfHint,
  sfInput,
  sfLabel,
  sfOutlineBtn,
  sfPrimaryBtn,
  sfTextarea,
} from "@/components/cases/case-form-styles";
import {
  buildCreatePayload,
  buildUpdatePayload,
} from "@/components/cases/case-payload";
import {
  joinE164,
  PhoneE164Field,
  splitE164,
} from "@/components/cases/PhoneE164Field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { CreateCase } from "@/shared/schemas";
import type { CustomerCaseView } from "@/shared/types/dto";

export type CaseFormValues = {
  fullName: string;
  dateOfBirth: string;
  dial: string;
  national: string;
  line1: string;
  city: string;
  country: string;
  nationalId: string;
  reason: string;
};

function emptyValues(): CaseFormValues {
  return {
    fullName: "",
    dateOfBirth: "",
    dial: "1",
    national: "",
    line1: "",
    city: "",
    country: "US",
    nationalId: "",
    reason: "",
  };
}

function fromCase(c: CustomerCaseView): CaseFormValues {
  const phone = splitE164(c.phone.startsWith("+") ? c.phone : `+${c.phone.replace(/\D/g, "")}`);
  // Customer view returns plaintext phone; team view is masked — prefer digits if present.
  const lookMasked = c.phone.includes("•");
  return {
    fullName: c.fullName,
    dateOfBirth: c.dateOfBirth,
    dial: lookMasked ? "1" : phone.dial,
    national: lookMasked ? "" : phone.national,
    line1: c.address.line1,
    city: c.address.city,
    country: c.address.country,
    nationalId: "",
    reason: c.reason,
  };
}

type CaseFormProps = {
  mode: "create" | "edit";
  caseId?: string;
  initialCase?: CustomerCaseView;
};

export function CaseForm({ mode, caseId, initialCase }: CaseFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<CaseFormValues>(() =>
    initialCase ? fromCase(initialCase) : emptyValues(),
  );
  const [maskedNationalId, setMaskedNationalId] = useState(
    initialCase?.nationalId ?? null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function setField<K extends keyof CaseFormValues>(key: K, value: CaseFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const phone = joinE164(values.dial, values.national);
    const candidate = {
      fullName: values.fullName,
      dateOfBirth: values.dateOfBirth,
      phone,
      address: {
        line1: values.line1,
        city: values.city,
        country: values.country.trim().toUpperCase(),
      },
      nationalId:
        mode === "edit" && values.nationalId.trim() === ""
          ? "PLACEHOLDER"
          : values.nationalId,
      reason: values.reason,
    };

    // Create always validates full schema; edit validates with optional nationalId.
    if (mode === "create") {
      const parsed = CreateCase.safeParse(candidate);
      if (!parsed.success) {
        setFieldErrors(clientHintsFromZod(parsed.error.issues));
        return;
      }
      setSubmitting(true);
      try {
        const payload = buildCreatePayload(parsed.data);
        const created = await createCase(payload);
        afterSave(created);
        router.push(`/cases/${created.id}`);
        router.refresh();
      } catch (err) {
        handleApiError(err);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Edit: validate always-sent fields; nationalId only when replacing.
    const editCandidate = {
      fullName: values.fullName,
      dateOfBirth: values.dateOfBirth,
      phone,
      address: candidate.address,
      nationalId: values.nationalId.trim(),
      reason: values.reason,
    };
    const { nationalId: nationalIdForEdit, ...withoutNationalId } = editCandidate;
    const baseCheck = CreateCase.omit({ nationalId: true }).safeParse(withoutNationalId);
    if (!baseCheck.success) {
      setFieldErrors(clientHintsFromZod(baseCheck.error.issues));
      return;
    }
    if (nationalIdForEdit.length > 0) {
      const idCheck = CreateCase.shape.nationalId.safeParse(nationalIdForEdit);
      if (!idCheck.success) {
        setFieldErrors(
          clientHintsFromZod(idCheck.error.issues.map((i) => ({ ...i, path: ["nationalId"] }))),
        );
        return;
      }
    }

    if (!caseId) {
      setFormError("Something went wrong");
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildUpdatePayload(editCandidate);
      const updated = await updateCase(caseId, payload);
      afterSave(updated);
    } catch (err) {
      handleApiError(err);
    } finally {
      setSubmitting(false);
    }
  }

  function afterSave(saved: CaseView) {
    setMaskedNationalId(saved.nationalId);
    setValues((prev) => ({ ...prev, nationalId: "" }));
  }

  function handleApiError(err: unknown) {
    if (err instanceof ApiError) {
      const fields = fieldErrorsFromApi(err);
      if (Object.keys(fields).length > 0) {
        setFieldErrors(fields);
        return;
      }
      setFormError("Something went wrong");
      return;
    }
    setFormError("Something went wrong");
  }

  const nationalIdHint = maskedNationalId
    ? `${maskedNationalId}, enter a new value to replace`
    : null;

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {formError ? <Alert variant="destructive">{formError}</Alert> : null}

      <section className="space-y-4" aria-labelledby="personal-details-heading">
        <h2
          id="personal-details-heading"
          className="text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
        >
          Personal details
        </h2>

        <div className="space-y-2">
          <Label htmlFor="fullName" className={sfLabel}>
            Full name
          </Label>
          <Input
            id="fullName"
            name="fullName"
            className={sfInput}
            value={values.fullName}
            onChange={(e) => setField("fullName", e.target.value)}
            placeholder="Jordan Example"
            autoComplete="name"
            aria-invalid={fieldErrors.fullName ? true : undefined}
          />
          {fieldErrors.fullName ? (
            <p className="text-sm text-destructive" role="alert">
              {fieldErrors.fullName}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="dateOfBirth" className={sfLabel}>
            Date of birth
          </Label>
          <Input
            id="dateOfBirth"
            name="dateOfBirth"
            type="date"
            className={sfInput}
            value={values.dateOfBirth}
            onChange={(e) => setField("dateOfBirth", e.target.value)}
            aria-invalid={fieldErrors.dateOfBirth ? true : undefined}
          />
          {fieldErrors.dateOfBirth ? (
            <p className="text-sm text-destructive" role="alert">
              {fieldErrors.dateOfBirth}
            </p>
          ) : null}
        </div>

        <PhoneE164Field
          dial={values.dial}
          national={values.national}
          onDialChange={(d) => setField("dial", d)}
          onNationalChange={(n) => setField("national", n)}
          error={fieldErrors.phone}
        />
      </section>

      <section
        className="space-y-4 border-t border-[var(--sf-border)] pt-5"
        aria-labelledby="address-heading"
      >
        <h2
          id="address-heading"
          className="text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
        >
          Address
        </h2>

        <div className="space-y-2">
          <Label htmlFor="line1" className={sfLabel}>
            Address line 1
          </Label>
          <Input
            id="line1"
            name="line1"
            className={sfInput}
            value={values.line1}
            onChange={(e) => setField("line1", e.target.value)}
            placeholder="10 Oak Avenue"
            autoComplete="address-line1"
            aria-invalid={fieldErrors["address.line1"] ? true : undefined}
          />
          {fieldErrors["address.line1"] ? (
            <p className="text-sm text-destructive" role="alert">
              {fieldErrors["address.line1"]}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="city" className={sfLabel}>
              City
            </Label>
            <Input
              id="city"
              name="city"
              className={sfInput}
              value={values.city}
              onChange={(e) => setField("city", e.target.value)}
              placeholder="Oakland"
              autoComplete="address-level2"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="country" className={sfLabel}>
              Country
            </Label>
            <Input
              id="country"
              name="country"
              className={sfInput}
              value={values.country}
              onChange={(e) => setField("country", e.target.value)}
              maxLength={2}
              placeholder="US"
              autoComplete="country"
              aria-invalid={fieldErrors["address.country"] ? true : undefined}
            />
            {fieldErrors["address.country"] ? (
              <p className="text-sm text-destructive" role="alert">
                {fieldErrors["address.country"]}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section
        className="space-y-4 border-t border-[var(--sf-border)] pt-5"
        aria-labelledby="identity-heading"
      >
        <h2
          id="identity-heading"
          className="text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
        >
          Identity & reason
        </h2>

        <div className="space-y-2">
          <Label htmlFor="nationalId" className={sfLabel}>
            National ID
          </Label>
          {nationalIdHint ? (
            <p className={cn(sfHint)} data-testid="national-id-mask">
              {nationalIdHint}
            </p>
          ) : null}
          <Input
            id="nationalId"
            name="nationalId"
            className={sfInput}
            value={values.nationalId}
            onChange={(e) => setField("nationalId", e.target.value)}
            autoComplete="off"
            placeholder={
              mode === "edit" ? "Enter a new value to replace" : "AB-1234-4417"
            }
            aria-invalid={fieldErrors.nationalId ? true : undefined}
          />
          {fieldErrors.nationalId ? (
            <p className="text-sm text-destructive" role="alert">
              {fieldErrors.nationalId}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="reason" className={sfLabel}>
            Reason
          </Label>
          <textarea
            id="reason"
            name="reason"
            rows={4}
            value={values.reason}
            onChange={(e) => setField("reason", e.target.value)}
            className={sfTextarea}
            placeholder="Account opening review"
            data-testid="case-reason"
            aria-invalid={fieldErrors.reason ? true : undefined}
          />
          {fieldErrors.reason ? (
            <p className="text-sm text-destructive" role="alert">
              {fieldErrors.reason}
            </p>
          ) : null}
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-t border-[var(--sf-border)] pt-5">
        <Button type="submit" className={sfPrimaryBtn} disabled={submitting}>
          {submitting ? "Saving…" : mode === "create" ? "Create case" : "Save changes"}
        </Button>
        {mode === "edit" && caseId ? (
          <Button asChild type="button" variant="outline" className={sfOutlineBtn}>
            <Link href={`/cases/${caseId}`}>Cancel</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
