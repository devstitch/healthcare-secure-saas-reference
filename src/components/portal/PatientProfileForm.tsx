"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import {
  updateMyPatient,
  type PatientAddress,
  type PatientSelfView,
} from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  initial: PatientSelfView;
};

/**
 * Patient self-edit: phone / email / address + version only (H18-T1).
 */
export function PatientProfileForm({ initial }: Props) {
  const router = useRouter();
  const [version, setVersion] = useState(initial.version);
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [email, setEmail] = useState(initial.email ?? "");
  const [line1, setLine1] = useState(initial.address?.line1 ?? "");
  const [city, setCity] = useState(initial.address?.city ?? "");
  const [country, setCountry] = useState(initial.address?.country ?? "US");
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setConflict(false);
    setSaved(false);
    setSaving(true);

    const address: PatientAddress | null =
      line1.trim() && city.trim() && country.trim()
        ? { line1: line1.trim(), city: city.trim(), country: country.trim().toUpperCase() }
        : null;

    const payload = {
      version,
      phone: phone.trim() || null,
      email: email.trim() || null,
      address,
    };

    try {
      const updated = await updateMyPatient(initial.id, payload);
      setVersion(updated.version);
      setPhone(updated.phone ?? "");
      setEmail(updated.email ?? "");
      setLine1(updated.address?.line1 ?? "");
      setCity(updated.address?.city ?? "");
      setCountry(updated.address?.country ?? "US");
      setSaved(true);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.code === "CONFLICT")) {
        setConflict(true);
        setError("This profile was updated elsewhere. Reload the latest version before saving.");
      } else {
        setError("Could not save profile. Check the fields and try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      className="mx-auto max-w-xl space-y-5"
      noValidate
      data-testid="patient-profile-form"
    >
      <div className="rounded-xl border border-[var(--sf-border)] bg-white p-4 text-sm">
        <p className="text-[0.6875rem] uppercase tracking-wide text-[var(--sf-muted)]">Read only</p>
        <dl className="mt-2 grid gap-2" data-phi>
          <div>
            <dt className="text-[var(--sf-muted)]">Legal name</dt>
            <dd className="font-medium text-[var(--sf-ink)]">{initial.legalName}</dd>
          </div>
          <div>
            <dt className="text-[var(--sf-muted)]">Date of birth</dt>
            <dd className="font-medium text-[var(--sf-ink)]">{initial.dateOfBirth}</dd>
          </div>
          <div>
            <dt className="text-[var(--sf-muted)]">MRN</dt>
            <dd className="font-medium text-[var(--sf-ink)] [font-family:var(--font-home-mono),monospace]">
              {initial.mrn}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--sf-muted)]">Insurance</dt>
            <dd className="font-medium text-[var(--sf-ink)]">
              {initial.insuranceMemberIdLast4
                ? `•••• ${initial.insuranceMemberIdLast4}`
                : "Not on file"}
            </dd>
          </div>
        </dl>
      </div>

      {error ? (
        <Alert variant="destructive" data-testid="profile-error">
          {error}
          {conflict ? (
            <div className="mt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="profile-reload"
                onClick={() => {
                  router.refresh();
                  window.location.reload();
                }}
              >
                Reload latest
              </Button>
            </div>
          ) : null}
        </Alert>
      ) : null}
      {saved ? (
        <Alert variant="success" data-testid="profile-saved">
          Profile updated.
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="profile-phone">Phone</Label>
        <Input
          id="profile-phone"
          name="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          data-testid="profile-phone"
          autoComplete="tel"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-email">Email</Label>
        <Input
          id="profile-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          data-testid="profile-email"
          autoComplete="email"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-line1">Address line</Label>
        <Input
          id="profile-line1"
          name="address.line1"
          value={line1}
          onChange={(e) => setLine1(e.target.value)}
          data-testid="profile-line1"
          autoComplete="street-address"
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="profile-city">City</Label>
          <Input
            id="profile-city"
            name="address.city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            data-testid="profile-city"
            autoComplete="address-level2"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-country">Country</Label>
          <Input
            id="profile-country"
            name="address.country"
            value={country}
            maxLength={2}
            onChange={(e) => setCountry(e.target.value.toUpperCase())}
            data-testid="profile-country"
            autoComplete="country"
          />
        </div>
      </div>

      <input type="hidden" name="version" value={version} data-testid="profile-version" />

      <Button type="submit" disabled={saving} data-testid="profile-save">
        {saving ? "Saving…" : "Save contact details"}
      </Button>
    </form>
  );
}
