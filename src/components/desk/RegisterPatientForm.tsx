"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { createPatient } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function issueHint(path: string, issue: string): string {
  if (issue === "date_yyyy_mm_dd") return "Use YYYY-MM-DD.";
  if (issue.includes("email")) return "Enter a valid email.";
  if (issue === "too_small" || issue.includes("min")) return "Required.";
  if (path === "insuranceMemberId") return "At least 4 characters.";
  if (path.startsWith("emergencyContact")) return "Name and phone required together.";
  return "Check this field.";
}

/**
 * Front-desk patient registration (H21). On success navigates to opaque patient id.
 */
export function RegisterPatientForm() {
  const router = useRouter();
  const [legalName, setLegalName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("US");
  const [insuranceMemberId, setInsuranceMemberId] = useState("");
  const [ecName, setEcName] = useState("");
  const [ecPhone, setEcPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSaving(true);

    const payload: Parameters<typeof createPatient>[0] = {
      legalName: legalName.trim(),
      dateOfBirth,
    };
    if (phone.trim()) payload.phone = phone.trim();
    if (email.trim()) payload.email = email.trim();
    if (line1.trim() && city.trim() && country.trim()) {
      payload.address = {
        line1: line1.trim(),
        city: city.trim(),
        country: country.trim().toUpperCase(),
      };
    }
    if (insuranceMemberId.trim()) payload.insuranceMemberId = insuranceMemberId.trim();
    if (ecName.trim() && ecPhone.trim()) {
      payload.emergencyContact = { name: ecName.trim(), phone: ecPhone.trim() };
    }

    try {
      const created = await createPatient(payload);
      router.push(`/desk/patients/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED" && err.fields?.length) {
        const mapped: Record<string, string> = {};
        for (const f of err.fields) {
          mapped[f.path] = issueHint(f.path, f.issue);
        }
        setFieldErrors(mapped);
        setError("Fix the highlighted fields and try again.");
      } else {
        setError("Could not register the patient. Try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto max-w-xl space-y-4"
      noValidate
      data-testid="register-patient-form"
    >
      {error ? (
        <Alert variant="destructive" data-testid="register-error">
          {error}
        </Alert>
      ) : null}

      <Field
        id="reg-legal-name"
        label="Legal name"
        value={legalName}
        onChange={setLegalName}
        error={fieldErrors.legalName}
        testId="reg-legal-name"
        required
      />
      <Field
        id="reg-dob"
        label="Date of birth"
        type="date"
        value={dateOfBirth}
        onChange={setDateOfBirth}
        error={fieldErrors.dateOfBirth}
        testId="reg-dob"
        required
      />
      <Field
        id="reg-phone"
        label="Phone"
        value={phone}
        onChange={setPhone}
        error={fieldErrors.phone}
        testId="reg-phone"
      />
      <Field
        id="reg-email"
        label="Email"
        type="email"
        value={email}
        onChange={setEmail}
        error={fieldErrors.email}
        testId="reg-email"
      />

      <fieldset className="space-y-3 rounded-xl border border-[var(--sf-border)] p-4">
        <legend className="px-1 text-sm font-medium text-[var(--sf-ink)]">Address</legend>
        <Field
          id="reg-line1"
          label="Line 1"
          value={line1}
          onChange={setLine1}
          error={fieldErrors["address.line1"]}
          testId="reg-line1"
        />
        <Field
          id="reg-city"
          label="City"
          value={city}
          onChange={setCity}
          error={fieldErrors["address.city"]}
          testId="reg-city"
        />
        <Field
          id="reg-country"
          label="Country (ISO-2)"
          value={country}
          onChange={setCountry}
          error={fieldErrors["address.country"]}
          testId="reg-country"
        />
      </fieldset>

      <Field
        id="reg-insurance"
        label="Insurance member ID"
        value={insuranceMemberId}
        onChange={setInsuranceMemberId}
        error={fieldErrors.insuranceMemberId}
        testId="reg-insurance"
      />

      <fieldset className="space-y-3 rounded-xl border border-[var(--sf-border)] p-4">
        <legend className="px-1 text-sm font-medium text-[var(--sf-ink)]">Emergency contact</legend>
        <Field
          id="reg-ec-name"
          label="Name"
          value={ecName}
          onChange={setEcName}
          error={fieldErrors["emergencyContact.name"]}
          testId="reg-ec-name"
        />
        <Field
          id="reg-ec-phone"
          label="Phone"
          value={ecPhone}
          onChange={setEcPhone}
          error={fieldErrors["emergencyContact.phone"]}
          testId="reg-ec-phone"
        />
      </fieldset>

      <Button type="submit" disabled={saving} data-testid="reg-submit">
        {saving ? "Registering…" : "Register patient"}
      </Button>
    </form>
  );
}

function Field(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  testId: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={props.id}>
        {props.label}
        {props.required ? " *" : ""}
      </Label>
      <Input
        id={props.id}
        type={props.type ?? "text"}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        data-testid={props.testId}
        aria-invalid={Boolean(props.error)}
        required={props.required}
      />
      {props.error ? (
        <p className="text-xs text-red-700" data-testid={`field-error-${props.testId}`}>
          {props.error}
        </p>
      ) : null}
    </div>
  );
}
