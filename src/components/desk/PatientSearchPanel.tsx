"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { searchPatients, type PatientSearchHit } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
    <div className="space-y-6" data-testid="patient-search-panel">
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-white p-4"
        data-testid="patient-search-form"
        method="post"
      >
        <div className="flex flex-wrap gap-2 text-sm">
          <Button
            type="button"
            variant={mode === "name" ? "default" : "outline"}
            size="sm"
            data-testid="search-mode-name"
            onClick={() => setMode("name")}
          >
            Name + DOB
          </Button>
          <Button
            type="button"
            variant={mode === "mrn" ? "default" : "outline"}
            size="sm"
            data-testid="search-mode-mrn"
            onClick={() => setMode("mrn")}
          >
            Exact MRN
          </Button>
        </div>

        {mode === "name" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="search-name">Legal name</Label>
              <Input
                id="search-name"
                data-testid="search-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="search-dob">Date of birth</Label>
              <Input
                id="search-dob"
                type="date"
                data-testid="search-dob"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="search-mrn">MRN</Label>
            <Input
              id="search-mrn"
              data-testid="search-mrn"
              value={mrn}
              onChange={(e) => setMrn(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}

        {error ? (
          <Alert variant="destructive" data-testid="search-error">
            {error}
          </Alert>
        ) : null}

        <Button type="submit" disabled={searching} data-testid="search-submit">
          {searching ? "Searching…" : "Search"}
        </Button>
      </form>

      {results ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--sf-border)] bg-white">
          <table className="w-full min-w-[28rem] text-left text-sm" data-testid="search-results">
            <thead className="border-b border-[var(--sf-border)] text-xs uppercase tracking-wide text-[var(--sf-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">MRN</th>
                <th className="px-4 py-3 font-medium">DOB</th>
                <th className="px-4 py-3 font-medium"> </th>
              </tr>
            </thead>
            <tbody>
              {results.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-[var(--sf-muted)]">
                    No patients matched.
                  </td>
                </tr>
              ) : (
                results.map((hit) => (
                  <tr
                    key={hit.id}
                    className="border-b border-[var(--sf-border)] last:border-0"
                    data-testid="search-result-row"
                  >
                    <td className="px-4 py-3 text-[var(--sf-ink)]">{hit.legalName}</td>
                    <td className="px-4 py-3 [font-family:var(--font-home-mono),monospace] text-[var(--sf-ink)]">
                      {hit.mrn}
                    </td>
                    <td className="px-4 py-3 text-[var(--sf-muted)]">{hit.dateOfBirth ?? "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/desk/patients/${hit.id}`}
                        className="text-[var(--sf-blue)] hover:underline"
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
      ) : null}
    </div>
  );
}
