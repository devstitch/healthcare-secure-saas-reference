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
    <div className="space-y-4" data-testid="care-patient-search">
      <form
        onSubmit={onSubmit}
        method="post"
        className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4"
      >
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === "name" ? "default" : "outline"}
            onClick={() => setMode("name")}
          >
            Name + DOB
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "mrn" ? "default" : "outline"}
            onClick={() => setMode("mrn")}
          >
            Exact MRN
          </Button>
        </div>
        {mode === "name" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="care-search-name">Legal name</Label>
              <Input
                id="care-search-name"
                data-testid="care-search-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="care-search-dob">Date of birth</Label>
              <Input
                id="care-search-dob"
                type="date"
                data-testid="care-search-dob"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="care-search-mrn">MRN</Label>
            <Input
              id="care-search-mrn"
              data-testid="care-search-mrn"
              value={mrn}
              onChange={(e) => setMrn(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}
        {error ? (
          <Alert variant="destructive" data-testid="care-search-error">
            {error}
          </Alert>
        ) : null}
        <Button type="submit" disabled={searching} data-testid="care-search-submit">
          {searching ? "Searching…" : "Search my patients"}
        </Button>
      </form>

      {results ? (
        <ul className="space-y-2" data-testid="care-search-results">
          {results.length === 0 ? (
            <li className="text-sm text-[var(--sf-muted)]">No patients matched in your care team.</li>
          ) : (
            results.map((hit) => (
              <li key={hit.id} className="rounded-lg border border-[var(--sf-border)] bg-white px-3 py-2 text-sm">
                <Link
                  href={`/care/patients/${hit.id}`}
                  className="font-medium text-[var(--sf-blue)] hover:underline"
                  data-testid="care-search-open"
                >
                  {hit.legalName}
                </Link>
                <span className="text-[var(--sf-muted)]"> · {hit.mrn}</span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
