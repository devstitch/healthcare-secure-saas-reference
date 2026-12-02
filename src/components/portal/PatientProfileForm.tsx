"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  CalendarDays,
  FileText,
  Globe2,
  Home,
  IdCard,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  ShieldCheck,
} from "lucide-react";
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
import { cn } from "@/lib/utils";

type Props = {
  initial: PatientSelfView;
};

function ReadonlyRow({
  icon,
  label,
  value,
  mono,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[0.75rem] font-medium text-[#64748B]">{label}</p>
        <p
          className={cn(
            "mt-0.5 text-sm font-semibold text-[#0F172A]",
            mono && "[font-family:var(--font-home-mono),ui-monospace,monospace]",
          )}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function FieldShell({
  icon,
  label,
  htmlFor,
  children,
  className,
}: {
  icon: ReactNode;
  label: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-sm focus-within:border-[#0C5FFC] focus-within:ring-2 focus-within:ring-[#0C5FFC]/20",
        className,
      )}
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <Label htmlFor={htmlFor} className="text-[0.75rem] font-medium text-[#64748B]">
          {label}
        </Label>
        {children}
      </div>
    </div>
  );
}

const fieldInputClass =
  "h-8 border-0 bg-transparent p-0 text-sm font-semibold text-[#0F172A] shadow-none focus-visible:ring-0";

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
      className="space-y-4"
      noValidate
      data-testid="patient-profile-form"
    >
      <div className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]">
        {/* Read-only banner */}
        <div className="border-b border-[#E6EAF2] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3 rounded-xl bg-[#E8F1FF] px-3.5 py-3 text-sm text-[#0F172A]">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0C5FFC] shadow-sm">
              <Shield className="h-4 w-4" aria-hidden />
            </span>
            <p>
              <span className="font-semibold uppercase tracking-wide text-[#0C5FFC]">
                Read only
              </span>
              <span className="text-[#64748B]">
                {" "}
                — Your insurance information is shown for reference only.
              </span>
            </p>
          </div>
        </div>

        {/* Read-only demographics + illustration */}
        <div className="grid gap-6 border-b border-[#E6EAF2] px-5 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-center">
          <dl className="grid gap-5" data-phi>
            <ReadonlyRow
              icon={<IdCard className="h-4 w-4" aria-hidden />}
              label="Legal name"
              value={initial.legalName}
            />
            <ReadonlyRow
              icon={<CalendarDays className="h-4 w-4" aria-hidden />}
              label="Date of birth"
              value={initial.dateOfBirth}
            />
            <ReadonlyRow
              icon={<FileText className="h-4 w-4" aria-hidden />}
              label="MRN"
              value={initial.mrn}
              mono
            />
            <ReadonlyRow
              icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
              label="Insurance"
              value={
                initial.insuranceMemberIdLast4
                  ? `•••• ${initial.insuranceMemberIdLast4}`
                  : "Not on file"
              }
            />
          </dl>

          <div
            aria-hidden
            className="relative mx-auto hidden h-44 w-full max-w-[13.5rem] lg:block"
          >
            <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.14)_0%,transparent_70%)]" />
            <div className="absolute left-4 top-6 h-16 w-16 rounded-full bg-[rgba(21,185,254,0.12)]" />
            <div className="absolute bottom-4 right-2 h-12 w-12 rounded-full bg-[rgba(12,95,252,0.10)]" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-28 w-24 items-center justify-center rounded-[1.75rem] bg-[linear-gradient(160deg,#0C5FFC_0%,#15B9FE_100%)] shadow-[0_18px_40px_-18px_rgba(12,95,252,0.7)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-[#0C5FFC]">
                  <span className="text-2xl font-semibold leading-none">+</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Editable contact fields */}
        <div className="space-y-3 px-5 py-6 sm:px-6">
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

          <FieldShell
            icon={<Phone className="h-4 w-4" aria-hidden />}
            label="Phone"
            htmlFor="profile-phone"
          >
            <Input
              id="profile-phone"
              name="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              data-testid="profile-phone"
              autoComplete="tel"
              className={fieldInputClass}
            />
          </FieldShell>

          <FieldShell
            icon={<Mail className="h-4 w-4" aria-hidden />}
            label="Email"
            htmlFor="profile-email"
          >
            <Input
              id="profile-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="profile-email"
              autoComplete="email"
              className={fieldInputClass}
            />
          </FieldShell>

          <FieldShell
            icon={<Home className="h-4 w-4" aria-hidden />}
            label="Address line"
            htmlFor="profile-line1"
          >
            <Input
              id="profile-line1"
              name="address.line1"
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              data-testid="profile-line1"
              autoComplete="street-address"
              className={fieldInputClass}
            />
          </FieldShell>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldShell
              icon={<MapPin className="h-4 w-4" aria-hidden />}
              label="City"
              htmlFor="profile-city"
            >
              <Input
                id="profile-city"
                name="address.city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                data-testid="profile-city"
                autoComplete="address-level2"
                className={fieldInputClass}
              />
            </FieldShell>

            <FieldShell
              icon={<Globe2 className="h-4 w-4" aria-hidden />}
              label="Country"
              htmlFor="profile-country"
            >
              <div className="relative">
                <Input
                  id="profile-country"
                  name="address.country"
                  value={country}
                  maxLength={2}
                  onChange={(e) => setCountry(e.target.value.toUpperCase())}
                  data-testid="profile-country"
                  autoComplete="country"
                  className={cn(fieldInputClass, "pr-6")}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-0 flex items-center text-[#94A3B8]"
                >
                  ▾
                </span>
              </div>
            </FieldShell>
          </div>

          <input type="hidden" name="version" value={version} data-testid="profile-version" />

          <Button
            type="submit"
            disabled={saving}
            data-testid="profile-save"
            className="mt-2 h-11 gap-2 rounded-[12px] bg-[#0C5FFC] px-5 font-medium text-white hover:bg-[#0A54E0]"
          >
            <Save className="h-4 w-4" aria-hidden />
            {saving ? "Saving…" : "Save contact details"}
          </Button>
        </div>
      </div>
    </form>
  );
}
