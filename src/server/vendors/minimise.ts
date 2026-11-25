import "server-only";

const ALLOWED = new Set([
  "reasonForVisit",
  "symptoms",
  "medications",
  "allergies",
  "history",
  "ageBand",
]);

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;
const MRN = /\bMRN[-_]?[A-Z0-9]+\b/gi;
const DATE = /\b\d{4}-\d{2}-\d{2}\b/g;
const LONG_DIGITS = /\b\d{6,}\b/g;

export function ageBand(dob: Date, now = new Date()): string {
  const years = Math.floor((now.getTime() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
  const band = Math.floor(years / 10) * 10;
  return `${band}-${band + 9}`;
}

export function scrubText(text: string, nameTokens: string[]): string {
  let out = text;
  out = out.replace(EMAIL, "[removed]");
  out = out.replace(PHONE, "[removed]");
  out = out.replace(MRN, "[removed]");
  out = out.replace(DATE, "[removed]");
  out = out.replace(LONG_DIGITS, "[removed]");
  for (const token of nameTokens) {
    if (token.length < 3) continue;
    const re = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    out = out.replace(re, "[removed]");
  }
  return out;
}

export function minimiseIntake(
  clinical: {
    reasonForVisit: string;
    symptoms: string[];
    medications: Array<{ name: string; dose: string; frequency: string }>;
    allergies: string[];
    history: string;
  },
  patient: { legalName: string; dateOfBirth: Date; emergencyContactName?: string | null },
): Record<string, unknown> {
  const tokens = [
    ...patient.legalName.split(/\s+/),
    ...(patient.emergencyContactName ? patient.emergencyContactName.split(/\s+/) : []),
  ];
  const payload: Record<string, unknown> = {
    reasonForVisit: scrubText(clinical.reasonForVisit, tokens),
    symptoms: clinical.symptoms.map((s) => scrubText(s, tokens)),
    medications: clinical.medications.map((m) => ({
      name: scrubText(m.name, tokens),
      dose: scrubText(m.dose, tokens),
      frequency: scrubText(m.frequency, tokens),
    })),
    allergies: clinical.allergies.map((a) => scrubText(a, tokens)),
    history: scrubText(clinical.history, tokens),
    ageBand: ageBand(patient.dateOfBirth),
  };
  for (const key of Object.keys(payload)) {
    if (!ALLOWED.has(key)) delete payload[key];
  }
  return payload;
}

export { ALLOWED as MINIMISED_KEYS };
