"use client";

import { useRouter } from "next/navigation";
import {
  Calendar,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  ShieldPlus,
  UserRound,
} from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@/client/api";
import {
  updatePatientFrontDesk,
  type FrontDeskPatientView,
  type PatientAddress,
} from "@/client/api/healthcare";
import { InsuranceRevealDialog } from "@/components/desk/InsuranceRevealDialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type DeskIntakeStatus = "received" | "not_started";

type Props = {
  initial: FrontDeskPatientView;
  intakeStatus: DeskIntakeStatus;
};

const fieldClass =
  "h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm placeholder:text-[#94A3B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

const dateInputChromeClass =
  "relative pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:w-10 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0";

/**
 * Front-desk demographics editor + insurance reveal + intake status only (H21 / HC-05).
 */
export function DeskPatientDemographics({ initial, intakeStatus }: Props) {
  const router = useRouter();
  const revealBtnRef = useRef<HTMLButtonElement>(null);
  const [version, setVersion] = useState(initial.version);
  const [legalName, setLegalName] = useState(initial.legalName);
  const [dateOfBirth, setDateOfBirth] = useState(initial.dateOfBirth);
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [email, setEmail] = useState(initial.email ?? "");
  const [line1, setLine1] = useState(asAddress(initial.address)?.line1 ?? "");
  const [city, setCity] = useState(asAddress(initial.address)?.city ?? "");
  const [country, setCountry] = useState(asAddress(initial.address)?.country ?? "US");
  const [insuranceMemberId, setInsuranceMemberId] = useState("");
  const [ecName, setEcName] = useState(initial.emergencyContact?.name ?? "");
  const [ecPhone, setEcPhone] = useState(initial.emergencyContact?.phone ?? "");
  const [last4, setLast4] = useState(initial.insuranceMemberIdLast4);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setConflict(false);
    setSaving(true);

    const address: PatientAddress | null =
      line1.trim() && city.trim() && country.trim()
        ? { line1: line1.trim(), city: city.trim(), country: country.trim().toUpperCase() }
        : null;

    const payload: Parameters<typeof updatePatientFrontDesk>[1] = {
      version,
      legalName: legalName.trim(),
      dateOfBirth,
      phone: phone.trim() || null,
      email: email.trim() || null,
      address,
    };
    if (insuranceMemberId.trim()) {
      payload.insuranceMemberId = insuranceMemberId.trim();
    }
    if (ecName.trim() && ecPhone.trim()) {
      payload.emergencyContact = { name: ecName.trim(), phone: ecPhone.trim() };
    }

    try {
      const updated = await updatePatientFrontDesk(initial.id, payload);
      setVersion(updated.version);
      setLegalName(updated.legalName);
      setDateOfBirth(updated.dateOfBirth);
      setPhone(updated.phone ?? "");
      setEmail(updated.email ?? "");
      setLine1(asAddress(updated.address)?.line1 ?? "");
      setCity(asAddress(updated.address)?.city ?? "");
      setCountry(asAddress(updated.address)?.country ?? "US");
      setLast4(updated.insuranceMemberIdLast4);
      setEcName(updated.emergencyContact?.name ?? "");
      setEcPhone(updated.emergencyContact?.phone ?? "");
      setInsuranceMemberId("");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.code === "CONFLICT")) {
        setConflict(true);
        setError("This record was updated elsewhere. Reload the latest version before saving.");
      } else {
        setError("Could not save demographics. Check the fields and try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5" data-testid="desk-patient-demographics">
      <div className="grid gap-4 sm:grid-cols-2">
        <div
          className="rounded-2xl border border-[#E6EAF2] bg-white px-5 py-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)]"
          data-testid="intake-status"
        >
          <p className="text-[0.75rem] font-medium text-[#64748B]">Intake</p>
          <p className="mt-1 text-sm font-semibold text-[#0F172A]">
            {intakeStatus === "received" ? "Received ✓" : "Not started"}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6EAF2] bg-white px-5 py-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)]">
          <p className="text-[0.75rem] font-medium text-[#64748B]">MRN</p>
          <p
            className="mt-1 text-sm font-semibold text-[#0F172A] [font-family:var(--font-home-mono),monospace]"
            data-testid="patient-mrn"
            data-phi
          >
            {initial.mrn}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]">
              <CreditCard className="h-3.5 w-3.5" aria-hidden />
              Insurance
            </p>
            <p className="mt-1 text-sm font-semibold text-[#0F172A]" data-testid="insurance-last4">
              {last4 ? `•••• ${last4}` : "Not on file"}
            </p>
          </div>
          {last4 ? (
            <Button
              ref={revealBtnRef}
              type="button"
              variant="outline"
              size="sm"
              data-testid="reveal-insurance"
              className="h-9 rounded-[10px] border-[#E2E8F0]"
              onClick={() => setRevealOpen(true)}
            >
              Reveal
            </Button>
          ) : null}
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] sm:p-6"
        noValidate
        data-testid="desk-patient-form"
      >
        {error ? (
          <Alert variant="destructive" data-testid="desk-patient-error">
            {error}
            {conflict ? (
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="reload-latest"
                  onClick={() => router.refresh()}
                >
                  Reload latest
                </Button>
              </div>
            ) : null}
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="desk-legal-name"
            label="Legal name"
            icon={<UserRound className="h-3.5 w-3.5" aria-hidden />}
            value={legalName}
            onChange={setLegalName}
            testId="desk-legal-name"
          />
          <Field
            id="desk-dob"
            label="Date of birth"
            icon={<Calendar className="h-3.5 w-3.5" aria-hidden />}
            type="date"
            value={dateOfBirth}
            onChange={setDateOfBirth}
            testId="desk-dob"
            withCalendarChrome
          />
          <Field
            id="desk-phone"
            label="Phone"
            icon={<Phone className="h-3.5 w-3.5" aria-hidden />}
            value={phone}
            onChange={setPhone}
            testId="desk-phone"
            placeholder="Phone number"
          />
          <Field
            id="desk-email"
            label="Email"
            icon={<Mail className="h-3.5 w-3.5" aria-hidden />}
            type="email"
            value={email}
            onChange={setEmail}
            testId="desk-email"
            placeholder="Email address"
          />
        </div>

        <section className="space-y-3 rounded-xl bg-[#F3F7FC] p-4 sm:p-5">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
            <MapPin className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
            Address
          </h2>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,0.9fr)]">
            <Field
              id="desk-line1"
              label="Line 1"
              value={line1}
              onChange={setLine1}
              testId="desk-line1"
              placeholder="Street address, apt, suite"
            />
            <Field
              id="desk-city"
              label="City"
              value={city}
              onChange={setCity}
              testId="desk-city"
              placeholder="City name"
            />
            <Field
              id="desk-country"
              label="Country"
              value={country}
              onChange={setCountry}
              testId="desk-country"
              placeholder="US"
            />
          </div>
        </section>

        <Field
          id="desk-insurance-new"
          label="New insurance member ID (optional)"
          icon={<CreditCard className="h-3.5 w-3.5" aria-hidden />}
          value={insuranceMemberId}
          onChange={setInsuranceMemberId}
          testId="desk-insurance-new"
          placeholder="Enter new member ID to replace"
          autoComplete="off"
        />

        <section className="space-y-3 rounded-xl bg-[#F3F7FC] p-4 sm:p-5">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
            <ShieldPlus className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
            Emergency contact
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="desk-ec-name"
              label="Name"
              value={ecName}
              onChange={setEcName}
              testId="desk-ec-name"
              placeholder="Contact name"
            />
            <Field
              id="desk-ec-phone"
              label="Phone"
              value={ecPhone}
              onChange={setEcPhone}
              testId="desk-ec-phone"
              placeholder="Contact phone number"
            />
          </div>
        </section>

        <Button
          type="submit"
          disabled={saving}
          data-testid="desk-patient-save"
          className="h-10 rounded-[10px] bg-[#0C5FFC] px-4 font-medium text-white hover:bg-[#0A54E0]"
        >
          {saving ? "Saving…" : "Save demographics"}
        </Button>
      </form>

      <InsuranceRevealDialog
        open={revealOpen}
        onClose={() => setRevealOpen(false)}
        patientId={initial.id}
        returnFocusRef={revealBtnRef}
      />
    </div>
  );
}

function Field(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  testId: string;
  type?: string;
  placeholder?: string;
  icon?: ReactNode;
  withCalendarChrome?: boolean;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={props.id}
        className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
      >
        {props.icon}
        {props.label}
      </Label>
      <div className={props.withCalendarChrome ? "relative" : undefined}>
        <Input
          id={props.id}
          type={props.type ?? "text"}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          data-testid={props.testId}
          placeholder={props.placeholder}
          autoComplete={props.autoComplete}
          className={cn(fieldClass, props.withCalendarChrome && dateInputChromeClass)}
        />
        {props.withCalendarChrome ? (
          <Calendar
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden
          />
        ) : null}
      </div>
    </div>
  );
}

function asAddress(value: unknown): PatientAddress | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.line1 === "string" &&
    typeof v.city === "string" &&
    typeof v.country === "string"
  ) {
    return { line1: v.line1, city: v.city, country: v.country };
  }
  return null;
}
