import "server-only";

/** Healthcare actions (docs/healthcare/04 §3). */
export const HEALTH_ACTIONS = [
  "patient:read:demographics",
  "patient:update:demographics",
  "patient:search",
  "patient:create",
  "patient:reveal:insurance",
  "patient:read:clinical",
  "appointment:list",
  "appointment:create",
  "appointment:update",
  "appointment:checkin",
  "appointment:cancel",
  "intake:create",
  "intake:update",
  "intake:submit",
  "intake:read",
  "intake:review",
  "intake:amend",
  "note:create",
  "note:read",
  "document:upload",
  "document:list",
  "document:view",
  "document:download",
  "document:share",
  "ai:summarise",
  "ai:review",
  "careteam:assign",
  "careteam:remove",
  "emergency:request",
  "emergency:review",
  "audit:read:phi",
  "audit:read:security",
  "accessreport:read:self",
  "accessreport:read:any",
  "user:manage",
  "mfa:reset",
] as const;

export type HealthAction = (typeof HEALTH_ACTIONS)[number];

export const DOCUMENT_CATEGORIES = [
  "ID_CARD",
  "INSURANCE_CARD",
  "LAB_RESULT",
  "REFERRAL",
  "IMAGING_REPORT",
  "CONSENT",
  "OTHER_CLINICAL",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export type HealthPolicyUser = {
  id: string;
  role: "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER";
};

export type HealthResource = {
  patientUserId?: string | null;
  category?: DocumentCategory;
  uploadedBySelf?: boolean;
  sharedWithPatient?: boolean;
};

export type HealthCtx = {
  careTeamActive: boolean;
  emergencyActive: boolean;
  isSelf: boolean;
  vendorAiAllowed: boolean;
};

const FRONT_DESK_DOCS: readonly DocumentCategory[] = ["ID_CARD", "INSURANCE_CARD"];

/**
 * Central healthcare authorization (docs/healthcare/04). Pure: no DB, no I/O.
 * Deny by default.
 */
export function canHealth(
  user: HealthPolicyUser,
  action: HealthAction | string,
  r: HealthResource = {},
  ctx: HealthCtx,
): boolean {
  if (!(HEALTH_ACTIONS as readonly string[]).includes(action)) return false;
  const a = action as HealthAction;
  const onTeam = ctx.careTeamActive;
  const emergency = ctx.emergencyActive;
  const clinical = onTeam || emergency;

  switch (a) {
    case "patient:read:demographics":
      switch (user.role) {
        case "PATIENT":
          return ctx.isSelf;
        case "FRONT_DESK":
          return true;
        case "CLINICIAN":
          return clinical;
        case "ADMIN":
        case "PRIVACY_OFFICER":
          return true; // name+MRN DTO only
      }
      return false;

    case "patient:update:demographics":
      if (user.role === "PATIENT") return ctx.isSelf;
      if (user.role === "FRONT_DESK") return true;
      return false;

    case "patient:search":
      return (
        user.role === "FRONT_DESK" ||
        user.role === "CLINICIAN" ||
        user.role === "ADMIN" ||
        user.role === "PRIVACY_OFFICER"
      );

    case "patient:create":
      return user.role === "FRONT_DESK";

    case "patient:reveal:insurance":
      return user.role === "FRONT_DESK";

    case "patient:read:clinical":
      return user.role === "CLINICIAN" && clinical;

    case "appointment:list":
      if (user.role === "PATIENT") return ctx.isSelf;
      if (user.role === "FRONT_DESK") return true;
      if (user.role === "CLINICIAN") return true; // scoped in SQL to own schedule / care team
      return false;

    case "appointment:create":
      if (user.role === "FRONT_DESK") return true;
      if (user.role === "PATIENT") return ctx.isSelf;
      return false;

    case "appointment:update":
    case "appointment:checkin":
      return user.role === "FRONT_DESK";

    case "appointment:cancel":
      if (user.role === "FRONT_DESK") return true;
      if (user.role === "PATIENT") return ctx.isSelf;
      return false;

    case "intake:create":
    case "intake:update":
    case "intake:submit":
      return user.role === "PATIENT" && ctx.isSelf;

    case "intake:read":
      if (user.role === "PATIENT") return ctx.isSelf;
      if (user.role === "CLINICIAN") return clinical;
      if (user.role === "FRONT_DESK") return true; // status-only DTO
      return false;

    case "intake:review":
    case "intake:amend":
      return user.role === "CLINICIAN" && onTeam;

    case "note:create":
      return user.role === "CLINICIAN" && onTeam;

    case "note:read":
      return user.role === "CLINICIAN" && clinical;

    case "document:upload":
      if (user.role === "PATIENT") return ctx.isSelf;
      if (user.role === "FRONT_DESK") {
        return !!r.category && FRONT_DESK_DOCS.includes(r.category);
      }
      if (user.role === "CLINICIAN") return onTeam;
      return false;

    // Listing has no single document: may this role see the patient's document list at all?
    // Which rows it sees is decided by documentsFor() (own/shared, ID+insurance, care team).
    case "document:list":
      if (user.role === "PATIENT") return ctx.isSelf;
      if (user.role === "FRONT_DESK") return true;
      if (user.role === "CLINICIAN") return clinical;
      return false;

    case "document:view":
    case "document:download":
      if (user.role === "PATIENT") {
        return ctx.isSelf && !!(r.uploadedBySelf || r.sharedWithPatient);
      }
      if (user.role === "FRONT_DESK") {
        return !!r.category && FRONT_DESK_DOCS.includes(r.category);
      }
      if (user.role === "CLINICIAN") return clinical;
      return false;

    case "document:share":
      return user.role === "CLINICIAN" && onTeam;

    case "ai:summarise":
      // Care-team gate here; BAA/vendor enablement is enforced in the vendor gateway (503).
      return user.role === "CLINICIAN" && onTeam;

    case "ai:review":
      return user.role === "CLINICIAN" && onTeam;

    case "careteam:assign":
    case "careteam:remove":
      return user.role === "ADMIN";

    case "emergency:request":
      return user.role === "CLINICIAN" && !onTeam;

    case "emergency:review":
    case "audit:read:phi":
    case "accessreport:read:any":
      return user.role === "PRIVACY_OFFICER";

    case "audit:read:security":
      return user.role === "ADMIN" || user.role === "PRIVACY_OFFICER";

    case "accessreport:read:self":
      return user.role === "PATIENT" && ctx.isSelf;

    case "user:manage":
    case "mfa:reset":
      return user.role === "ADMIN";
  }
}

/** UI allowedActions strings derived from canHealth. */
export function allowedActionsForPatient(
  user: HealthPolicyUser,
  ctx: HealthCtx,
  resource: HealthResource = {},
): string[] {
  return HEALTH_ACTIONS.filter((action) => canHealth(user, action, resource, ctx));
}
