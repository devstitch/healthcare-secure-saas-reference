"use client";

import Link from "next/link";
import { Calendar, CreditCard, Search, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { searchPatients, type PatientSearchHit } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm placeholder:text-[#94A3B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

const dateInputChromeClass =
  "relative pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:w-10 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0";

/**
 * Clinician search — POST body only; API scopes to own care-team patients (H23).
 */
export function CarePatientSearch() {
  const [mode, setMode] = useState<"mrn" | "name">("name");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [mrn, setMrn] = useState("");
  const [results, setResults] = useState<PatientSearchHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    return () => {
      setResults(null);
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSearching(true);
    try {
      const hits =
        mode === "mrn"
          ? await searchPatients({ mrn: mrn.trim() })
          : await searchPatients({ name: name.trim(), dob });
      setResults(hits);
    } catch (err) {
      setResults([]);
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        setError("Enter an exact MRN, or both name and date of birth.");
      } else {
        setError("Search failed. Try again.");
      }
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-5" data-testid="care-patient-search">
      <form
        onSubmit={onSubmit}
        method="post"
        className="space-y-5 rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <Search className="h-4 w-4" aria-hidden />
          </span>
          <h2 className="text-base font-semibold text-[#0F172A]">Search my patients</h2>
        </div>

        <div
          className="inline-flex rounded-[10px] bg-[#EEF2F7] p-1"
          role="group"
          aria-label="Search mode"
        >
          <button
            type="button"
            aria-pressed={mode === "name"}
            onClick={() => setMode("name")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
              mode === "name"
                ? "bg-[#0C5FFC] text-white shadow-[0_1px_2px_rgba(12,95,252,0.35)]"
                : "text-[#64748B] hover:text-[#0F172A]",
            )}
          >
            <UserRound className="h-4 w-4" aria-hidden />
            Name + DOB
          </button>
          <button
            type="button"
            aria-pressed={mode === "mrn"}
            onClick={() => setMode("mrn")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
              mode === "mrn"
                ? "bg-[#0C5FFC] text-white shadow-[0_1px_2px_rgba(12,95,252,0.35)]"
                : "text-[#64748B] hover:text-[#0F172A]",
            )}
          >
            <CreditCard className="h-4 w-4" aria-hidden />
            Exact MRN
          </button>
        </div>

        {mode === "name" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="care-search-name"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
              >
                <UserRound className="h-3.5 w-3.5" aria-hidden />
                Legal name
              </Label>
              <Input
                id="care-search-name"
                data-testid="care-search-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter patient name…"
                autoComplete="off"
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="care-search-dob"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden />
                Date of birth
              </Label>
              <div className="relative">
                <Input
                  id="care-search-dob"
                  type="date"
                  data-testid="care-search-dob"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={cn(fieldClass, dateInputChromeClass)}
                />
                <Calendar
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                  aria-hidden
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label
              htmlFor="care-search-mrn"
              className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
            >
              <CreditCard className="h-3.5 w-3.5" aria-hidden />
              MRN
            </Label>
            <Input
              id="care-search-mrn"
              data-testid="care-search-mrn"
              value={mrn}
              onChange={(e) => setMrn(e.target.value)}
              placeholder="Exact MRN…"
              autoComplete="off"
              className={fieldClass}
            />
          </div>
        )}

        {error ? (
          <Alert variant="destructive" data-testid="care-search-error">
            {error}
          </Alert>
        ) : null}

        <Button
          type="submit"
          disabled={searching}
          data-testid="care-search-submit"
          className="h-10 gap-2 rounded-[10px] bg-[#0C5FFC] px-4 font-medium text-white hover:bg-[#0A54E0]"
        >
          <Search className="h-4 w-4" aria-hidden />
          {searching ? "Searching…" : "Search my patients"}
        </Button>
      </form>

      {results ? (
        <div className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]">
          <ul className="divide-y divide-[#EEF2F7]" data-testid="care-search-results">
            {results.length === 0 ? (
              <li className="px-5 py-8 text-center text-sm text-[#64748B]">
                No patients matched in your care team.
              </li>
            ) : (
              results.map((hit) => (
                <li
                  key={hit.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#0F172A]">{hit.legalName}</p>
                    <p className="mt-0.5 text-xs text-[#64748B] [font-family:var(--font-home-mono),monospace]">
                      {hit.mrn}
                    </p>
                  </div>
                  <Link
                    href={`/care/patients/${hit.id}`}
                    className="inline-flex h-9 items-center rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-[#0C5FFC] hover:bg-[#F8FAFC]"
                    data-testid="care-search-open"
                  >
                    Open chart
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
