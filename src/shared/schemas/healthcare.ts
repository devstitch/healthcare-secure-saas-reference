import { z } from "zod";
import { trimmed, noControlChars } from "./common";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date_yyyy_mm_dd")
  .superRefine(noControlChars);

/**
 * Patient postal address (FH-15, R2): a strict object, never a free-form record. Same shape as the
 * Week 1 contract (line1, city, ISO-3166 alpha-2 country); unknown keys are rejected.
 */
export const PatientAddress = z
  .object({
    line1: trimmed(1, 120),
    city: trimmed(1, 60),
    country: z
      .string()
      .trim()
      .length(2)
      .regex(/^[A-Z]{2}$/, "invalid_country"),
  })
  .strict();
export type PatientAddressInput = z.infer<typeof PatientAddress>;

export const CreatePatient = z
  .object({
    legalName: trimmed(1, 200),
    dateOfBirth: dateOnly,
    phone: trimmed(7, 30).optional(),
    email: z.string().email().max(320).optional(),
    address: PatientAddress.optional(),
    insuranceMemberId: trimmed(4, 64).optional(),
    emergencyContact: z
      .object({
        name: trimmed(1, 200),
        phone: trimmed(7, 30),
      })
      .strict()
      .optional(),
    linkUserId: z.string().uuid().optional(),
  })
  .strict();
export type CreatePatientInput = z.infer<typeof CreatePatient>;

export const PatientSearch = z
  .object({
    name: trimmed(1, 200).optional(),
    dob: dateOnly.optional(),
    mrn: trimmed(1, 32).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.mrn) return;
    const hasName = Boolean(v.name);
    const hasDob = Boolean(v.dob);
    if (!(hasName && hasDob)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "require_mrn_or_name_and_dob",
        path: ["name"],
      });
    }
  });
export type PatientSearchInput = z.infer<typeof PatientSearch>;

export const UpdatePatientFrontDesk = z
  .object({
    version: z.number().int().positive(),
    legalName: trimmed(1, 200).optional(),
    dateOfBirth: dateOnly.optional(),
    phone: trimmed(7, 30).nullable().optional(),
    email: z.string().email().max(320).nullable().optional(),
    address: PatientAddress.nullable().optional(),
    insuranceMemberId: trimmed(4, 64).optional(),
    emergencyContact: z
      .object({
        name: trimmed(1, 200),
        phone: trimmed(7, 30),
      })
      .strict()
      .optional(),
  })
  .strict();
export type UpdatePatientFrontDeskInput = z.infer<typeof UpdatePatientFrontDesk>;

export const UpdatePatientSelf = z
  .object({
    version: z.number().int().positive(),
    phone: trimmed(7, 30).nullable().optional(),
    email: z.string().email().max(320).nullable().optional(),
    address: PatientAddress.nullable().optional(),
  })
  .strict();
export type UpdatePatientSelfInput = z.infer<typeof UpdatePatientSelf>;

export const RevealInsurance = z
  .object({
    reason: trimmed(10, 300),
  })
  .strict();
export type RevealInsuranceInput = z.infer<typeof RevealInsurance>;

export const AssignCareTeam = z
  .object({
    patientId: z.string().uuid(),
    staffUserId: z.string().uuid(),
    relation: trimmed(1, 64),
    endsAt: z.string().datetime().optional(),
  })
  .strict();
export type AssignCareTeamInput = z.infer<typeof AssignCareTeam>;

export const CareTeamQuery = z
  .object({
    patientId: z.string().uuid(),
  })
  .strict();
export type CareTeamQueryInput = z.infer<typeof CareTeamQuery>;

/** Admin patient lookup (ADR-011): exact legal name + exact MRN, body only (never in the URL, R13). */
export const AdminPatientLookup = z
  .object({
    legalName: trimmed(1, 200),
    mrn: trimmed(1, 32),
  })
  .strict();
export type AdminPatientLookupInput = z.infer<typeof AdminPatientLookup>;

export const AppointmentListQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    size: z.coerce.number().int().min(1).max(50).default(20),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    clinicianId: z.string().uuid().optional(),
    status: trimmed(1, 32).optional(),
    date: dateOnly.optional(),
  })
  .strict();
export type AppointmentListQueryInput = z.infer<typeof AppointmentListQuery>;

export const CreateAppointment = z
  .object({
    patientId: z.string().uuid(),
    clinicianId: z.string().uuid(),
    scheduledAt: z.string().datetime(),
    durationMin: z.number().int().min(5).max(480).default(30),
    visitType: trimmed(1, 64),
  })
  .strict();
export type CreateAppointmentInput = z.infer<typeof CreateAppointment>;

export const UpdateAppointment = z
  .object({
    version: z.number().int().positive(),
    scheduledAt: z.string().datetime().optional(),
    durationMin: z.number().int().min(5).max(480).optional(),
    visitType: trimmed(1, 64).optional(),
    clinicianId: z.string().uuid().optional(),
  })
  .strict();
export type UpdateAppointmentInput = z.infer<typeof UpdateAppointment>;

export const AppointmentTransition = z
  .object({
    action: z.enum(["SCHEDULE", "CHECK_IN", "COMPLETE", "CANCEL", "NO_SHOW"]),
  })
  .strict();
export type AppointmentTransitionInput = z.infer<typeof AppointmentTransition>;

const medication = z
  .object({
    name: trimmed(1, 200),
    dose: trimmed(1, 100),
    frequency: trimmed(1, 100),
  })
  .strict();

export const ClinicalPayload = z
  .object({
    reasonForVisit: trimmed(1, 2000),
    symptoms: z.array(trimmed(1, 200)).max(50).default([]),
    medications: z.array(medication).max(50).default([]),
    allergies: z.array(trimmed(1, 200)).max(50).default([]),
    history: trimmed(0, 4000).default(""),
  })
  .strict();
export type ClinicalPayloadInput = z.infer<typeof ClinicalPayload>;

export const CreateIntake = z
  .object({
    appointmentId: z.string().uuid(),
    clinical: ClinicalPayload,
  })
  .strict();
export type CreateIntakeInput = z.infer<typeof CreateIntake>;

export const UpdateIntake = z
  .object({
    clinical: ClinicalPayload,
  })
  .strict();
export type UpdateIntakeInput = z.infer<typeof UpdateIntake>;

export const AmendIntake = z
  .object({
    reason: trimmed(10, 500),
    clinical: ClinicalPayload,
  })
  .strict();
export type AmendIntakeInput = z.infer<typeof AmendIntake>;

export const CreateNote = z
  .object({
    body: trimmed(1, 5000),
  })
  .strict();
export type CreateNoteInput = z.infer<typeof CreateNote>;

export const AmendNote = z
  .object({
    reason: trimmed(10, 500),
    body: trimmed(1, 5000),
  })
  .strict();
export type AmendNoteInput = z.infer<typeof AmendNote>;

export const DocumentCategoryEnum = z.enum([
  "ID_CARD",
  "INSURANCE_CARD",
  "LAB_RESULT",
  "REFERRAL",
  "IMAGING_REPORT",
  "CONSENT",
  "OTHER_CLINICAL",
]);

export const EmergencyAccessRequest = z
  .object({
    mrn: trimmed(1, 32),
    reason: trimmed(20, 500),
  })
  .strict();
export type EmergencyAccessRequestInput = z.infer<typeof EmergencyAccessRequest>;

export const EmergencyReview = z
  .object({
    outcome: z.enum(["APPROPRIATE", "INAPPROPRIATE", "NEEDS_FOLLOW_UP"]),
    notes: trimmed(1, 2000).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.outcome === "INAPPROPRIATE" && !v.notes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "notes_required",
        path: ["notes"],
      });
    }
  });
export type EmergencyReviewInput = z.infer<typeof EmergencyReview>;

export const PrivacyAuditQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    size: z.coerce.number().int().min(1).max(100).default(20),
    patientId: z.string().uuid().optional(),
    actorId: z.string().uuid().optional(),
    action: z.string().min(1).max(64).optional(),
    emergency: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === "true")),
    outcome: z.enum(["ALLOW", "DENY"]).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  })
  .strict();
export type PrivacyAuditQueryInput = z.infer<typeof PrivacyAuditQuery>;

export const LegalHoldBody = z
  .object({
    hold: z.boolean(),
    reason: trimmed(10, 500),
  })
  .strict();
export type LegalHoldBodyInput = z.infer<typeof LegalHoldBody>;

export const AiSummaryDecision = z
  .object({
    decision: z.enum(["accept", "reject"]),
  })
  .strict();
export type AiSummaryDecisionInput = z.infer<typeof AiSummaryDecision>;
