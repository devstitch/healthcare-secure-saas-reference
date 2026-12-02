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
 * Front-desk patient search via POST body only (H21 / HC-29).
 * Never puts terms in the URL; clears results on unmount.
 */
export function PatientSearchPanel() {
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
      setName("");
      setDob("");
      setMrn("");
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
    <div className="space-y-5" data-testid="patient-search-panel">
      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] sm:p-5"
        data-testid="patient-search-form"
        method="post"
      >
        <div
          className="inline-flex rounded-[10px] bg-[#EEF2F7] p-1"
          role="group"
          aria-label="Search mode"
        >
          <button
            type="button"
            data-testid="search-mode-name"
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
            data-testid="search-mode-mrn"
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
                htmlFor="search-name"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
              >
                <UserRound className="h-3.5 w-3.5" aria-hidden />
                Legal name
              </Label>
              <Input
                id="search-name"
                data-testid="search-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter patient name…"
                autoComplete="off"
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="search-dob"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden />
                Date of birth
              </Label>
              <div className="relative">
                <Input
                  id="search-dob"
                  type="date"
                  data-testid="search-dob"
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
          <div className="max-w-fullspace-y-1.5">
            <Label
              htmlFor="search-mrn"
              className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#64748B]"
            >
              <CreditCard className="h-3.5 w-3.5" aria-hidden />
              MRN
            </Label>
            <Input
              id="search-mrn"
              data-testid="search-mrn"
              value={mrn}
              onChange={(e) => setMrn(e.target.value)}
              placeholder="Exact MRN…"
              autoComplete="off"
              className={fieldClass}
            />
          </div>
        )}

        {error ? (
          <Alert variant="destructive" data-testid="search-error">
            {error}
          </Alert>
        ) : null}

        <Button
          type="submit"
          disabled={searching}
          data-testid="search-submit"
          className="h-10 gap-2 rounded-[10px] bg-[#0C5FFC] px-4 font-medium text-white hover:bg-[#0A54E0]"
        >
          <Search className="h-4 w-4" aria-hidden />
          {searching ? "Searching…" : "Search"}
        </Button>
      </form>

      {results ? (
        <div className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm" data-testid="search-results">
              <thead>
                <tr className="bg-[#F7F9FC] text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-3 py-3.5">MRN</th>
                  <th className="px-3 py-3.5">DOB</th>
                  <th className="px-5 py-3.5 text-right"> </th>
                </tr>
              </thead>
              <tbody>
                {results.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-[#64748B]">
                      No patients matched.
                    </td>
                  </tr>
                ) : (
                  results.map((hit) => (
                    <tr
                      key={hit.id}
                      className="border-t border-[#EEF2F7] bg-white hover:bg-[#F8FAFC]"
                      data-testid="search-result-row"
                    >
                      <td className="px-5 py-4 font-medium text-[#0F172A]" data-phi>
                        {hit.legalName}
                      </td>
                      <td className="px-3 py-4 [font-family:var(--font-home-mono),monospace] text-[#0F172A]" data-phi>
                        {hit.mrn}
                      </td>
                      <td className="px-3 py-4 text-[#64748B]" data-phi>
                        {hit.dateOfBirth ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/desk/patients/${hit.id}`}
                          className="font-medium text-[#0C5FFC] hover:underline"
                          data-testid="search-open-patient"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
