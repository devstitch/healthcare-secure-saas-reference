"use client";

import { ChevronDown } from "lucide-react";
import { sfInput, sfLabel, sfSelect } from "@/components/cases/case-form-styles";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Common dial codes — value is digits only (no +). */
export const DIAL_CODES = [
  { code: "1", label: "US/CA (+1)" },
  { code: "44", label: "UK (+44)" },
  { code: "49", label: "DE (+49)" },
  { code: "33", label: "FR (+33)" },
  { code: "92", label: "PK (+92)" },
  { code: "91", label: "IN (+91)" },
  { code: "61", label: "AU (+61)" },
  { code: "81", label: "JP (+81)" },
] as const;

export function splitE164(phone: string): { dial: string; national: string } {
  const digits = phone.replace(/^\+/, "").replace(/\D/g, "");
  const sorted = [...DIAL_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const d of sorted) {
    if (digits.startsWith(d.code) && digits.length > d.code.length) {
      return { dial: d.code, national: digits.slice(d.code.length) };
    }
  }
  return { dial: "1", national: digits };
}

export function joinE164(dial: string, national: string): string {
  const n = national.replace(/\D/g, "");
  return `+${dial}${n}`;
}

type PhoneE164FieldProps = {
  id?: string;
  dial: string;
  national: string;
  onDialChange: (dial: string) => void;
  onNationalChange: (national: string) => void;
  error?: string;
  disabled?: boolean;
};

export function PhoneE164Field({
  id = "phone",
  dial,
  national,
  onDialChange,
  onNationalChange,
  error,
  disabled,
}: PhoneE164FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className={sfLabel}>
        Phone
      </Label>
      <div className="flex gap-2">
        <div className="relative shrink-0">
          <select
            aria-label="Country calling code"
            className={cn(sfSelect, "min-w-[8.5rem]")}
            value={dial}
            onChange={(e) => onDialChange(e.target.value)}
            disabled={disabled}
          >
            {DIAL_CODES.map((d) => (
              <option key={d.code} value={d.code}>
                {d.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
            aria-hidden
          />
        </div>
        <Input
          id={id}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="4155550147"
          className={sfInput}
          value={national}
          onChange={(e) => onNationalChange(e.target.value)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
