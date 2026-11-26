import type { ClinicalPayloadInput } from "@/shared/schemas";
import { coerceClinicalPayload } from "@/lib/clinical-payload";

export type ClinicalFieldDiff = {
  field: string;
  label: string;
  before: string;
  after: string;
  changed: boolean;
};

function medsText(meds: ClinicalPayloadInput["medications"]): string {
  if (!meds.length) return "None";
  return meds.map((m) => `${m.name} (${m.dose}, ${m.frequency})`).join("; ");
}

function listText(items: string[]): string {
  return items.length ? items.join(", ") : "None";
}

/** Field-level plain-text diff between two clinical payloads (H24). */
export function diffClinical(beforeRaw: unknown, afterRaw: unknown): ClinicalFieldDiff[] {
  const before = coerceClinicalPayload(beforeRaw);
  const after = coerceClinicalPayload(afterRaw);

  const rows: Array<{ field: string; label: string; before: string; after: string }> = [
    {
      field: "reasonForVisit",
      label: "Reason",
      before: before.reasonForVisit,
      after: after.reasonForVisit,
    },
    {
      field: "symptoms",
      label: "Symptoms",
      before: listText(before.symptoms),
      after: listText(after.symptoms),
    },
    {
      field: "medications",
      label: "Medications",
      before: medsText(before.medications),
      after: medsText(after.medications),
    },
    {
      field: "allergies",
      label: "Allergies",
      before: listText(before.allergies),
      after: listText(after.allergies),
    },
    {
      field: "history",
      label: "History",
      before: before.history || "None",
      after: after.history || "None",
    },
  ];

  return rows.map((r) => ({
    ...r,
    changed: r.before !== r.after,
  }));
}
