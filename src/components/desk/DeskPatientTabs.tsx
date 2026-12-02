"use client";

import { FileText, UserRound } from "lucide-react";
import { useState } from "react";
import {
  DeskPatientDemographics,
  type DeskIntakeStatus,
} from "@/components/desk/DeskPatientDemographics";
import { DeskIdInsuranceDocs } from "@/components/desk/DeskIdInsuranceDocs";
import type { FrontDeskPatientView, PatientDocumentView } from "@/client/api/healthcare";
import { cn } from "@/lib/utils";

type Props = {
  patient: FrontDeskPatientView;
  intakeStatus: DeskIntakeStatus;
  documents: PatientDocumentView[];
};

export function DeskPatientTabs({ patient, intakeStatus, documents }: Props) {
  const [tab, setTab] = useState<"demographics" | "documents">("demographics");

  return (
    <div className="space-y-5" data-testid="desk-patient-tabs">
      <div
        className="inline-flex rounded-[10px] bg-[#EEF2F7] p-1"
        role="tablist"
        aria-label="Patient sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "demographics"}
          data-testid="tab-demographics"
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
            tab === "demographics"
              ? "bg-[#0C5FFC] text-white shadow-[0_1px_2px_rgba(12,95,252,0.35)]"
              : "text-[#64748B] hover:text-[#0F172A]",
          )}
          onClick={() => setTab("demographics")}
        >
          <UserRound className="h-4 w-4" aria-hidden />
          Demographics
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "documents"}
          data-testid="tab-documents"
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
            tab === "documents"
              ? "bg-[#0C5FFC] text-white shadow-[0_1px_2px_rgba(12,95,252,0.35)]"
              : "text-[#64748B] hover:text-[#0F172A]",
          )}
          onClick={() => setTab("documents")}
        >
          <FileText className="h-4 w-4" aria-hidden />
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
