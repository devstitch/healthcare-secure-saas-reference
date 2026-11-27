"use client";

import { useState } from "react";
import {
  DeskPatientDemographics,
  type DeskIntakeStatus,
} from "@/components/desk/DeskPatientDemographics";
import { DeskIdInsuranceDocs } from "@/components/desk/DeskIdInsuranceDocs";
import type { FrontDeskPatientView, PatientDocumentView } from "@/client/api/healthcare";

type Props = {
  patient: FrontDeskPatientView;
  intakeStatus: DeskIntakeStatus;
  documents: PatientDocumentView[];
};

export function DeskPatientTabs({ patient, intakeStatus, documents }: Props) {
  const [tab, setTab] = useState<"demographics" | "documents">("demographics");

  return (
    <div className="space-y-4" data-testid="desk-patient-tabs">
      <div className="flex gap-2" role="tablist" aria-label="Patient sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "demographics"}
          data-testid="tab-demographics"
          className={`rounded-md px-3 py-1.5 text-sm ${
            tab === "demographics"
              ? "bg-[var(--sf-ink)] text-white"
              : "bg-[var(--sf-border)]/40 text-[var(--sf-muted)]"
          }`}
          onClick={() => setTab("demographics")}
        >
          Demographics
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "documents"}
          data-testid="tab-documents"
          className={`rounded-md px-3 py-1.5 text-sm ${
            tab === "documents"
              ? "bg-[var(--sf-ink)] text-white"
              : "bg-[var(--sf-border)]/40 text-[var(--sf-muted)]"
          }`}
          onClick={() => setTab("documents")}
        >
          ID &amp; insurance
        </button>
      </div>

      {tab === "demographics" ? (
        <DeskPatientDemographics initial={patient} intakeStatus={intakeStatus} />
      ) : (
        <DeskIdInsuranceDocs patientId={patient.id} initial={documents} />
      )}
    </div>
  );
}
