import { describe, expect, it } from "vitest";
import {
  HEALTH_ACTIONS,
  allowedActionsForPatient,
  canHealth,
  type DocumentCategory,
  type HealthAction,
  type HealthCtx,
  type HealthPolicyUser,
  type HealthResource,
} from "@/server/policy/healthcare";
import {
  toAdminPatientRef,
  toClinicianPatientView,
  toFrontDeskPatientView,
  toPatientSelfView,
  toPrivacyPatientRef,
} from "@/server/dto/healthcare/patient-views";
import {
  toClinicianIntakeView,
  toFrontDeskIntakeStatus,
  toPatientIntakeView,
} from "@/server/dto/healthcare/intake-views";
import {
  toClinicianDocumentView,
  toFrontDeskDocumentView,
  toPatientDocumentView,
} from "@/server/dto/healthcare/document-views";

type Actor =
  | "patientSelf"
  | "patientOther"
  | "frontDesk"
  | "clinicianTeam"
  | "clinicianOther"
  | "clinicianEmergency"
  | "admin"
  | "privacy";

const users: Record<Actor, HealthPolicyUser> = {
  patientSelf: { id: "p1", role: "PATIENT" },
  patientOther: { id: "p2", role: "PATIENT" },
  frontDesk: { id: "fd", role: "FRONT_DESK" },
  clinicianTeam: { id: "c1", role: "CLINICIAN" },
  clinicianOther: { id: "c2", role: "CLINICIAN" },
  clinicianEmergency: { id: "c3", role: "CLINICIAN" },
  admin: { id: "ad", role: "ADMIN" },
  privacy: { id: "po", role: "PRIVACY_OFFICER" },
};

function ctxFor(actor: Actor): HealthCtx {
  switch (actor) {
    case "patientSelf":
      return { isSelf: true, careTeamActive: false, emergencyActive: false, vendorAiAllowed: false };
    case "patientOther":
      return { isSelf: false, careTeamActive: false, emergencyActive: false, vendorAiAllowed: false };
    case "clinicianTeam":
      return { isSelf: false, careTeamActive: true, emergencyActive: false, vendorAiAllowed: true };
    case "clinicianEmergency":
      return { isSelf: false, careTeamActive: false, emergencyActive: true, vendorAiAllowed: false };
    case "clinicianOther":
      return { isSelf: false, careTeamActive: false, emergencyActive: false, vendorAiAllowed: false };
    default:
      return { isSelf: false, careTeamActive: false, emergencyActive: false, vendorAiAllowed: false };
  }
}

/** Hand-written from docs/healthcare/04 §4 — not derived from canHealth. */
const EXPECT: Record<HealthAction, Partial<Record<Actor, boolean>>> = {
  "patient:read:demographics": {
    patientSelf: true,
    patientOther: false,
    frontDesk: true,
    clinicianTeam: true,
    clinicianOther: false,
    clinicianEmergency: true,
    admin: true,
    privacy: true,
  },
  "patient:update:demographics": {
    patientSelf: true,
    patientOther: false,
    frontDesk: true,
    clinicianTeam: false,
    clinicianOther: false,
    clinicianEmergency: false,
    admin: false,
    privacy: false,
  },
  "patient:search": {
    patientSelf: false,
    patientOther: false,
    frontDesk: true,
    clinicianTeam: true,
    clinicianOther: true,
    clinicianEmergency: true,
    admin: true,
    privacy: true,
  },
  "patient:create": { frontDesk: true },
  "patient:reveal:insurance": { frontDesk: true },
  "patient:read:clinical": {
    clinicianTeam: true,
    clinicianEmergency: true,
    clinicianOther: false,
  },
  "appointment:list": {
    patientSelf: true,
    patientOther: false,
    frontDesk: true,
    clinicianTeam: true,
    clinicianOther: true,
    clinicianEmergency: true,
  },
  "appointment:create": { patientSelf: true, frontDesk: true },
  "appointment:update": { frontDesk: true },
  "appointment:checkin": { frontDesk: true },
  "appointment:cancel": { patientSelf: true, frontDesk: true },
  "intake:create": { patientSelf: true },
  "intake:update": { patientSelf: true },
  "intake:submit": { patientSelf: true },
  "intake:read": {
    patientSelf: true,
    frontDesk: true,
    clinicianTeam: true,
    clinicianEmergency: true,
    clinicianOther: false,
  },
  "intake:review": { clinicianTeam: true, clinicianEmergency: false },
  "intake:amend": { clinicianTeam: true, clinicianEmergency: false },
  "note:create": { clinicianTeam: true, clinicianEmergency: false },
  "note:read": { clinicianTeam: true, clinicianEmergency: true, clinicianOther: false },
  "document:upload": {
    patientSelf: true,
    frontDesk: true,
    clinicianTeam: true,
    clinicianEmergency: false,
  },
  "document:list": {
    patientSelf: true,
    frontDesk: true,
    clinicianTeam: true,
    clinicianEmergency: true,
  },
  "document:view": {
    patientSelf: true,
    frontDesk: true,
    clinicianTeam: true,
    clinicianEmergency: true,
  },
  "document:download": {
    patientSelf: true,
    frontDesk: true,
    clinicianTeam: true,
    clinicianEmergency: true,
  },
  "document:share": { clinicianTeam: true, clinicianEmergency: false },
  "ai:summarise": { clinicianTeam: true, clinicianEmergency: false, clinicianOther: false },
  "ai:review": { clinicianTeam: true },
  "careteam:assign": { admin: true },
  "careteam:remove": { admin: true },
  "emergency:request": { clinicianOther: true, clinicianTeam: false, clinicianEmergency: true },
  "emergency:review": { privacy: true },
  "audit:read:phi": { privacy: true, admin: false },
  "audit:read:security": { admin: true, privacy: true },
  "accessreport:read:self": { patientSelf: true, patientOther: false },
  "accessreport:read:any": { privacy: true },
  "user:manage": { admin: true },
  "mfa:reset": { admin: true },
};

const ACTORS = Object.keys(users) as Actor[];

function resourceFor(action: HealthAction, actor: Actor): HealthResource {
  if (action.startsWith("document:") || action === "document:upload") {
    if (actor === "frontDesk") return { category: "ID_CARD" };
    if (actor === "patientSelf") return { uploadedBySelf: true, sharedWithPatient: false };
    return { category: "LAB_RESULT" };
  }
  return {};
}

describe("J19 healthcare policy & DTOs", () => {
  const rows = HEALTH_ACTIONS.flatMap((action) =>
    ACTORS.map((actor) => ({
      action,
      actor,
      want: EXPECT[action][actor] ?? false,
    })),
  );

  it.each(rows)("J19-T1 matrix: $action / $actor → $want", ({ action, actor, want }) => {
    expect(
      canHealth(users[actor], action, resourceFor(action, actor), ctxFor(actor)),
    ).toBe(want);
  });

  it("J19-T2 unknown action → false", () => {
    expect(canHealth(users.admin, "case:read", {}, ctxFor("admin"))).toBe(false);
    expect(
      canHealth(
        { id: "x", role: "NOPE" as HealthPolicyUser["role"] },
        "patient:read:demographics",
        {},
        ctxFor("admin"),
      ),
    ).toBe(false);
  });

  it("J19-T3 CLINICIAN with expired care-team (ctx.careTeamActive false) → no clinical access", () => {
    const expired: HealthCtx = {
      isSelf: false,
      careTeamActive: false,
      emergencyActive: false,
      vendorAiAllowed: true,
    };
    expect(canHealth(users.clinicianTeam, "patient:read:clinical", {}, expired)).toBe(false);
    expect(canHealth(users.clinicianTeam, "intake:review", {}, expired)).toBe(false);
    expect(canHealth(users.clinicianTeam, "note:read", {}, expired)).toBe(false);
  });

  it("J19-T4 document category rules", () => {
    const fd = ctxFor("frontDesk");
    expect(
      canHealth(users.frontDesk, "document:view", { category: "ID_CARD" }, fd),
    ).toBe(true);
    expect(
      canHealth(users.frontDesk, "document:view", { category: "LAB_RESULT" }, fd),
    ).toBe(false);

    const self = ctxFor("patientSelf");
    expect(
      canHealth(users.patientSelf, "document:view", { uploadedBySelf: true }, self),
    ).toBe(true);
    expect(
      canHealth(users.patientSelf, "document:view", { sharedWithPatient: true }, self),
    ).toBe(true);
    expect(
      canHealth(users.patientSelf, "document:view", { uploadedBySelf: false, sharedWithPatient: false }, self),
    ).toBe(false);
  });

  it("J19-T5 (HC-07) admin and privacy DTO key sets contain no clinical/DOB/contact/document fields", () => {
    const p = {
      id: "1",
      mrn: "MRN-TEST-1",
      legalName: "Synthetic",
      dateOfBirth: new Date("1990-01-01"),
      phone: "+1",
      email: "x@example.test",
      address: {},
      insuranceMemberIdLast4: "1234",
      status: "ACTIVE",
      version: 1,
    };
    expect(Object.keys(toAdminPatientRef(p)).sort()).toEqual([
      "id",
      "legalHold",
      "legalName",
      "mrn",
    ]);
    expect(Object.keys(toPrivacyPatientRef(p)).sort()).toEqual(["id", "legalName", "mrn"]);
    for (const view of [toAdminPatientRef(p), toPrivacyPatientRef(p)]) {
      expect(view).not.toHaveProperty("dateOfBirth");
      expect(view).not.toHaveProperty("phone");
      expect(view).not.toHaveProperty("clinical");
      expect(view).not.toHaveProperty("documents");
    }
  });

  it("J19-T6 (HC-05) front-desk intake DTO key set = {id, status, submittedAt}", () => {
    const view = toFrontDeskIntakeStatus({
      id: "i1",
      status: "SUBMITTED",
      submittedAt: new Date("2026-01-01"),
    });
    expect(Object.keys(view).sort()).toEqual(["id", "status", "submittedAt"]);
  });

  it("J19-T7 allowedActionsForPatient consistent with canHealth for every matrix row", () => {
    for (const action of HEALTH_ACTIONS) {
      for (const actor of ACTORS) {
        const ctx = ctxFor(actor);
        const resource = resourceFor(action, actor);
        const allowed = allowedActionsForPatient(users[actor], ctx, resource).includes(action);
        expect(allowed).toBe(canHealth(users[actor], action, resource, ctx));
      }
    }
  });

  it("J19-T8 DTO key sets are pinned for every role view", () => {
    const p = {
      id: "1",
      mrn: "MRN-TEST-1",
      legalName: "Synthetic",
      dateOfBirth: new Date("1990-01-01"),
      phone: "+1",
      email: "x@example.test",
      address: { line1: "1" },
      insuranceMemberIdLast4: "1234",
      status: "ACTIVE",
      version: 1,
    };
    expect(Object.keys(toPatientSelfView(p)).sort()).toEqual([
      "address",
      "dateOfBirth",
      "email",
      "id",
      "insuranceMemberIdLast4",
      "legalName",
      "mrn",
      "phone",
      "status",
      "version",
    ]);
    expect(Object.keys(toFrontDeskPatientView(p)).sort()).toEqual([
      "address",
      "dateOfBirth",
      "email",
      "emergencyContact",
      "id",
      "insuranceMemberIdLast4",
      "legalName",
      "mrn",
      "phone",
      "status",
      "version",
    ]);
    expect(Object.keys(toClinicianPatientView(p)).sort()).toEqual([
      "address",
      "dateOfBirth",
      "email",
      "id",
      "insuranceMemberIdLast4",
      "legalName",
      "mrn",
      "phone",
      "status",
      "version",
    ]);
    expect(
      Object.keys(
        toClinicianIntakeView({
          id: "i",
          status: "SUBMITTED",
          submittedAt: null,
          versionNo: 1,
          clinical: { symptoms: "x" },
        }),
      ).sort(),
    ).toEqual(["clinical", "id", "status", "submittedAt", "versionNo"]);
    expect(
      Object.keys(
        toPatientIntakeView({
          id: "i",
          status: "DRAFT",
          submittedAt: null,
          versionNo: 1,
          clinical: {},
        }),
      ).sort(),
    ).toEqual(["clinical", "id", "status", "submittedAt", "versionNo"]);
    const doc = {
      id: "d",
      category: "LAB_RESULT" as DocumentCategory,
      mimeType: "application/pdf",
      sizeBytes: 1,
      scanStatus: "CLEAN",
      sharedWithPatient: false,
      createdAt: new Date(),
    };
    expect(Object.keys(toFrontDeskDocumentView(doc)).sort()).toEqual([
      "category",
      "createdAt",
      "id",
      "mimeType",
      "scanStatus",
      "sizeBytes",
    ]);
    expect(Object.keys(toClinicianDocumentView(doc)).sort()).toEqual(
      Object.keys(toPatientDocumentView(doc)).sort(),
    );
  });
});
