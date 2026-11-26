import { z } from "zod";
import { noControlChars, StatusEnum, trimmed } from "./common";

const phoneE164 = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, "invalid_e164")
  .superRefine(noControlChars);

const nationalId = z
  .string()
  .trim()
  .regex(/^[A-Z0-9-]{6,20}$/, "invalid_national_id");

const address = z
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

function assertAdultDob(iso: string, ctx: z.RefinementCtx): void {
  const dob = new Date(iso);
  if (Number.isNaN(dob.getTime())) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid_date" });
    return;
  }
  const now = new Date();
  if (dob.getTime() > now.getTime()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "future_date" });
    return;
  }
  const ageMs = now.getTime() - dob.getTime();
  const years = ageMs / (365.25 * 24 * 60 * 60 * 1000);
  if (years < 18) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "underage" });
  }
  if (years > 120) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "implausible_age" });
  }
}

const dateOfBirth = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_date")
  .superRefine(assertAdultDob);

export const CreateCase = z
  .object({
    fullName: trimmed(2, 100),
    dateOfBirth,
    phone: phoneE164,
    address,
    nationalId,
    reason: trimmed(1, 1000),
  })
  .strict();
export type CreateCaseInput = z.infer<typeof CreateCase>;

export const UpdateCase = CreateCase.partial()
  .strict()
  .superRefine((val, ctx) => {
    for (const banned of ["status", "ownerId", "assignedToId", "role"] as const) {
      if (Object.prototype.hasOwnProperty.call(val, banned)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [banned], message: "forbidden_field" });
      }
    }
  });
export type UpdateCaseInput = z.infer<typeof UpdateCase>;

export const Transition = z
  .object({
    to: StatusEnum,
    reason: trimmed(10, 500).optional(),
  })
  .strict();
export type TransitionInput = z.infer<typeof Transition>;

export const Reveal = z
  .object({
    field: z.enum(["nationalId", "address", "phone"]),
    reason: trimmed(10, 300),
  })
  .strict();
export type RevealInput = z.infer<typeof Reveal>;

export const Assign = z.object({ assigneeId: z.string().uuid() }).strict();
export type AssignInput = z.infer<typeof Assign>;

export const BreakGlass = z
  .object({
    caseId: z.string().uuid(),
    reason: trimmed(20, 500),
  })
  .strict();
export type BreakGlassInput = z.infer<typeof BreakGlass>;

export const UpdateUser = z
  .object({
    // Workforce roles only (FH-02) — admin never assigns PATIENT via this API.
    role: z.enum(["FRONT_DESK", "CLINICIAN", "ADMIN", "PRIVACY_OFFICER"]).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();
export type UpdateUserInput = z.infer<typeof UpdateUser>;

export const NoteBody = z.object({ body: trimmed(1, 2000) }).strict();
export type NoteBodyInput = z.infer<typeof NoteBody>;

/** Closed AuditAction catalogue (prisma enum / docs/09 §6 + docs/healthcare/06 §1). */
export const AuditActionEnum = z.enum([
  "AUTH_LOGIN_SUCCESS",
  "AUTH_LOGIN_FAILURE",
  "AUTH_LOGOUT",
  "USER_REGISTERED",
  "CASE_CREATED",
  "CASE_UPDATED",
  "CASE_STATUS_CHANGED",
  "CASE_ASSIGNED",
  "FIELD_REVEALED",
  "DOCUMENT_UPLOADED",
  "DOCUMENT_UPLOAD_REJECTED",
  "DOCUMENT_DOWNLOAD_URL_ISSUED",
  "BREAK_GLASS_STARTED",
  "BREAK_GLASS_ENDED",
  "USER_ROLE_CHANGED",
  "USER_DEACTIVATED",
  "ACCESS_DENIED",
  "MFA_ENROLLED",
  "MFA_CHALLENGE_FAILED",
  "MFA_RESET",
  "STEP_UP_SUCCESS",
  "AUTH_SESSION_EXPIRED",
  "PHI_VIEWED",
  "PHI_LISTED",
  "PATIENT_SEARCHED",
  "INSURANCE_REVEALED",
  "ACCESS_REPORT_VIEWED",
  "PATIENT_CREATED",
  "PATIENT_UPDATED",
  "APPOINTMENT_CREATED",
  "APPOINTMENT_UPDATED",
  "APPOINTMENT_STATUS_CHANGED",
  "INTAKE_CREATED",
  "INTAKE_UPDATED",
  "INTAKE_SUBMITTED",
  "INTAKE_REVIEWED",
  "INTAKE_AMENDED",
  "NOTE_CREATED",
  "NOTE_AMENDED",
  "DOCUMENT_VIEWED",
  "DOCUMENT_DOWNLOADED",
  "DOCUMENT_SHARED",
  "DOCUMENT_UNSHARED",
  "DOCUMENT_INTEGRITY_FAILED",
  "CARE_TEAM_ASSIGNED",
  "CARE_TEAM_REMOVED",
  "EMERGENCY_ACCESS_STARTED",
  "EMERGENCY_ACCESS_ENDED",
  "EMERGENCY_ACCESS_REVIEWED",
  "VENDOR_DISCLOSURE",
  "VENDOR_DISCLOSURE_BLOCKED",
  "AI_SUMMARY_ACCEPTED",
  "AI_SUMMARY_REJECTED",
  "RECORD_RETENTION_DELETED",
  "LEGAL_HOLD_SET",
  "LEGAL_HOLD_RELEASED",
]);

export const AuditQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    size: z.coerce.number().int().min(1).max(50).default(20),
    action: AuditActionEnum.optional(),
    actorId: z.string().uuid().optional(),
    resourceId: z.string().uuid().optional(),
    outcome: z.enum(["ALLOW", "DENY"]).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  })
  .strict();
export type AuditQueryInput = z.infer<typeof AuditQuery>;
