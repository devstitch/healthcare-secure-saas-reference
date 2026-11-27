"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import {
  updatePatientFrontDesk,
  type FrontDeskPatientView,
  type PatientAddress,
} from "@/client/api/healthcare";
import { InsuranceRevealDialog } from "@/components/desk/InsuranceRevealDialog";
import { Alert } from "@/components/ui/alert";

export type DeskIntakeStatus = "received" | "not_started";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  initial: FrontDeskPatientView;
  intakeStatus: DeskIntakeStatus;
};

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
    <div className="space-y-6" data-testid="desk-patient-demographics">
      <div
        className="rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3 text-sm"
        data-testid="intake-status"
      >
        <span className="text-[var(--sf-muted)]">Intake: </span>
        <span className="font-medium text-[var(--sf-ink)]">
          {intakeStatus === "received" ? "Received ✓" : "Not started"}
        </span>
      </div>

      <dl className="grid gap-2 rounded-xl border border-[var(--sf-border)] bg-white p-4 text-sm">
        <div>
          <dt className="text-[var(--sf-muted)]">MRN</dt>
          <dd
            className="font-medium text-[var(--sf-ink)] [font-family:var(--font-home-mono),monospace]"
            data-testid="patient-mrn"
          >
            {initial.mrn}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--sf-muted)]">Insurance</dt>
          <dd className="flex flex-wrap items-center gap-2 font-medium text-[var(--sf-ink)]">
            <span data-testid="insurance-last4">
              {last4 ? `•••• ${last4}` : "Not on file"}
            </span>
            {last4 ? (
              <Button
                ref={revealBtnRef}
                type="button"
                variant="outline"
                size="sm"
                data-testid="reveal-insurance"
                onClick={() => setRevealOpen(true)}
              >
                Reveal
              </Button>
            ) : null}
          </dd>
        </div>
      </dl>

      <form onSubmit={onSubmit} className="space-y-4" noValidate data-testid="desk-patient-form">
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

        <div className="space-y-1">
          <Label htmlFor="desk-legal-name">Legal name</Label>
          <Input
            id="desk-legal-name"
            data-testid="desk-legal-name"
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="desk-dob">Date of birth</Label>
          <Input
            id="desk-dob"
            type="date"
            data-testid="desk-dob"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="desk-phone">Phone</Label>
          <Input
            id="desk-phone"
            data-testid="desk-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="desk-email">Email</Label>
          <Input
            id="desk-email"
            type="email"
            data-testid="desk-email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="desk-line1">Address line 1</Label>
          <Input
            id="desk-line1"
            data-testid="desk-line1"
            value={line1}
            onChange={(e) => setLine1(e.target.value)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="desk-city">City</Label>
            <Input
              id="desk-city"
              data-testid="desk-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="desk-country">Country</Label>
            <Input
              id="desk-country"
              data-testid="desk-country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="desk-insurance-new">New insurance member ID (optional)</Label>
          <Input
            id="desk-insurance-new"
            data-testid="desk-insurance-new"
            value={insuranceMemberId}
            onChange={(e) => setInsuranceMemberId(e.target.value)}
            autoComplete="off"
          />
        </div>
        <fieldset className="space-y-3 rounded-xl border border-[var(--sf-border)] p-4">
          <legend className="px-1 text-sm font-medium">Emergency contact</legend>
          <div className="space-y-1">
            <Label htmlFor="desk-ec-name">Name</Label>
            <Input
              id="desk-ec-name"
              data-testid="desk-ec-name"
              value={ecName}
              onChange={(e) => setEcName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="desk-ec-phone">Phone</Label>
            <Input
              id="desk-ec-phone"
              data-testid="desk-ec-phone"
              value={ecPhone}
              onChange={(e) => setEcPhone(e.target.value)}
            />
          </div>
        </fieldset>

        <Button type="submit" disabled={saving} data-testid="desk-patient-save">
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
