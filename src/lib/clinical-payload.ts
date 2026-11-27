import { ClinicalPayload, type ClinicalPayloadInput } from "@/shared/schemas";

/** Placeholder used when creating a DRAFT before the patient fills reason. */
export const EMPTY_DRAFT_CLINICAL: ClinicalPayloadInput = {
  reasonForVisit: "Pending",
  symptoms: [],
  medications: [],
  allergies: [],
  history: "",
};

/**
 * Coerce stored clinical JSON into ClinicalPayload (handles older seed shapes).
 * Never throws — returns a safe empty draft on garbage input.
 */
export function coerceClinicalPayload(raw: unknown): ClinicalPayloadInput {
  const parsed = ClinicalPayload.safeParse(raw);
  if (parsed.success) return parsed.data;

  if (!raw || typeof raw !== "object") {
    return { ...EMPTY_DRAFT_CLINICAL };
  }

  const o = raw as Record<string, unknown>;
  const reason =
    typeof o.reasonForVisit === "string" && o.reasonForVisit.trim()
      ? o.reasonForVisit
      : typeof o.reason === "string" && o.reason.trim()
        ? o.reason
        : "Pending";

  const symptoms = Array.isArray(o.symptoms)
    ? o.symptoms.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    : typeof o.symptoms === "string" && o.symptoms.trim()
      ? [o.symptoms]
      : [];

  const allergies = Array.isArray(o.allergies)
    ? o.allergies.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    : typeof o.allergies === "string" && o.allergies.trim()
      ? [o.allergies]
      : [];

  const medications = Array.isArray(o.medications)
    ? o.medications
        .map((m) => {
          if (!m || typeof m !== "object") return null;
          const med = m as Record<string, unknown>;
          if (typeof med.name !== "string" || !med.name.trim()) return null;
          return {
            name: med.name,
            dose: typeof med.dose === "string" && med.dose.trim() ? med.dose : "—",
            frequency:
              typeof med.frequency === "string" && med.frequency.trim() ? med.frequency : "—",
          };
        })
        .filter((m): m is { name: string; dose: string; frequency: string } => m !== null)
    : typeof o.medications === "string" && o.medications.trim()
      ? [{ name: o.medications, dose: "—", frequency: "—" }]
      : [];

  const history = typeof o.history === "string" ? o.history : "";

  const again = ClinicalPayload.safeParse({
    reasonForVisit: reason,
    symptoms,
    medications,
    allergies,
    history,
  });
  if (again.success) return again.data;

  return {
    ...EMPTY_DRAFT_CLINICAL,
    reasonForVisit: reason.slice(0, 2000) || "Pending",
  };
}
