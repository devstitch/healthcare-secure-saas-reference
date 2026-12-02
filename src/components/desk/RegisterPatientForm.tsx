"use client";

import { useRouter } from "next/navigation";
import {
  Calendar,
  ChevronDown,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  ShieldPlus,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@/client/api";
import { createPatient } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function issueHint(path: string, issue: string): string {
  if (issue === "date_yyyy_mm_dd") return "Use YYYY-MM-DD.";
  if (issue.includes("email")) return "Enter a valid email.";
  if (issue === "too_small" || issue.includes("min")) return "Required.";
  if (path === "insuranceMemberId") return "At least 4 characters.";
  if (path.startsWith("emergencyContact")) return "Name and phone required together.";
  return "Check this field.";
}

const fieldClass =
  "h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm placeholder:text-[#94A3B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

const dateInputChromeClass =
  "relative pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:w-10 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0";

const selectClass = cn(fieldClass, "appearance-none pr-10");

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
      className="space-y-5 rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] sm:p-6"
      noValidate
      data-testid="register-patient-form"
    >
      {error ? (
        <Alert variant="destructive" data-testid="register-error">
          {error}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="reg-legal-name"
          label="Legal name"
          icon={<UserRound className="h-3.5 w-3.5" aria-hidden />}
          value={legalName}
          onChange={setLegalName}
          error={fieldErrors.legalName}
          testId="reg-legal-name"
          placeholder="Enter patient's legal name"
          required
        />
        <Field
          id="reg-dob"
          label="Date of birth"
          icon={<Calendar className="h-3.5 w-3.5" aria-hidden />}
          type="date"
          value={dateOfBirth}
          onChange={setDateOfBirth}
          error={fieldErrors.dateOfBirth}
          testId="reg-dob"
          required
          withCalendarChrome
        />
        <Field
          id="reg-phone"
          label="Phone"
          icon={<Phone className="h-3.5 w-3.5" aria-hidden />}
          value={phone}
          onChange={setPhone}
          error={fieldErrors.phone}
          testId="reg-phone"
          placeholder="Enter phone number"
        />
        <Field
          id="reg-email"
          label="Email"
          icon={<Mail className="h-3.5 w-3.5" aria-hidden />}
          type="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
          testId="reg-email"
          placeholder="Enter email address"
        />
      </div>

      <section className="space-y-3 rounded-xl bg-[#F3F7FC] p-4 sm:p-5">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
          <MapPin className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
          Address
        </h2>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,0.9fr)]">
          <Field
            id="reg-line1"
            label="Line 1"
            value={line1}
            onChange={setLine1}
            error={fieldErrors["address.line1"]}
            testId="reg-line1"
            placeholder="Street address, apt, suite"
          />
          <Field
            id="reg-city"
            label="City"
            value={city}
            onChange={setCity}
            error={fieldErrors["address.city"]}
            testId="reg-city"
            placeholder="City name"
          />
          <div className="space-y-1.5">
            <Label
              htmlFor="reg-country"
              className="text-[0.75rem] font-medium text-[#64748B]"
            >
              Country (ISO-2)
            </Label>
            <div className="relative">
              <select
                id="reg-country"
                data-testid="reg-country"
                className={selectClass}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                aria-invalid={Boolean(fieldErrors["address.country"])}
              >
                <option value="US">US</option>
                <option value="CA">CA</option>
                <option value="GB">GB</option>
                <option value="AU">AU</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden
              />
            </div>
            {fieldErrors["address.country"] ? (
              <p className="text-xs text-red-700" data-testid="field-error-reg-country">
                {fieldErrors["address.country"]}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <Field
        id="reg-insurance"
        label="Insurance member ID"
        icon={<CreditCard className="h-3.5 w-3.5" aria-hidden />}
        value={insuranceMemberId}
        onChange={setInsuranceMemberId}
        error={fieldErrors.insuranceMemberId}
        testId="reg-insurance"
        placeholder="Enter insurance member ID"
      />

      <section className="space-y-3 rounded-xl bg-[#F3F7FC] p-4 sm:p-5">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
          <ShieldPlus className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
          Emergency contact
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="reg-ec-name"
            label="Name"
            value={ecName}
            onChange={setEcName}
            error={fieldErrors["emergencyContact.name"]}
            testId="reg-ec-name"
            placeholder="Contact name"
          />
          <Field
            id="reg-ec-phone"
            label="Phone"
            value={ecPhone}
            onChange={setEcPhone}
            error={fieldErrors["emergencyContact.phone"]}
            testId="reg-ec-phone"
            placeholder="Contact phone number"
          />
        </div>
      </section>

      <Button
        type="submit"
        disabled={saving}
        data-testid="reg-submit"
        className="h-10 gap-2 rounded-[10px] bg-[#0C5FFC] px-4 font-medium text-white hover:bg-[#0A54E0]"
      >
        <UserPlus className="h-4 w-4" aria-hidden />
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
  placeholder?: string;
  icon?: ReactNode;
  withCalendarChrome?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={props.id}
        className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
      >
        {props.icon}
        {props.label}
        {props.required ? " *" : ""}
      </Label>
      <div className={props.withCalendarChrome ? "relative" : undefined}>
        <Input
          id={props.id}
          type={props.type ?? "text"}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          data-testid={props.testId}
          aria-invalid={Boolean(props.error)}
          required={props.required}
          placeholder={props.placeholder}
          className={cn(fieldClass, props.withCalendarChrome && dateInputChromeClass)}
        />
        {props.withCalendarChrome ? (
          <Calendar
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden
          />
        ) : null}
      </div>
      {props.error ? (
        <p className="text-xs text-red-700" data-testid={`field-error-${props.testId}`}>
          {props.error}
        </p>
      ) : null}
    </div>
  );
}
