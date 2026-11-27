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
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Intentional: scrub known name tokens after escape; literal RegExp would not work.
    // eslint-disable-next-line security/detect-non-literal-regexp -- escaped user/name token
    const re = new RegExp(escaped, "gi");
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
  // Null-safe (FH-06): an intake missing a field, or holding a string where a list is expected,
  // must minimise to empty values — never throw (a throw here used to surface as a 500).
  const text = (v: unknown) => scrubText(typeof v === "string" ? v : "", tokens);
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : typeof v === "string" && v ? [v] : []);
  const c = clinical as Partial<Record<keyof typeof clinical, unknown>>;
  const payload: Record<string, unknown> = {
    reasonForVisit: text(c.reasonForVisit),
    symptoms: list(c.symptoms).map(text),
    medications: list(c.medications).map((m) => {
      const med = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
      return { name: text(med.name), dose: text(med.dose), frequency: text(med.frequency) };
    }),
    allergies: list(c.allergies).map(text),
    history: text(c.history),
    ageBand: ageBand(patient.dateOfBirth),
  };
  return Object.fromEntries(Object.entries(payload).filter(([key]) => ALLOWED.has(key)));
}

export { ALLOWED as MINIMISED_KEYS };
