export type DocumentMeta = {
  id: string;
  name: string;
  sizeBytes: number;
  scanStatus: "PENDING" | "CLEAN" | "INFECTED";
};

export type AddressFull = { line1: string; city: string; country: string };
export type AddressCityOnly = { city: string; country: string };

/** Internal note (docs/06 §7 `internalNotes`): Team (assigned) and Admin only. */
export type InternalNoteView = { id: string; body: string; createdAt: string };

export type CustomerCaseView = {
  id: string;
  status: string;
  fullName: string;
  dateOfBirth: string;
  phone: string;
  address: AddressFull;
  nationalId: string;
  reason: string;
  documents: DocumentMeta[];
  allowedActions: string[];
};

export type TeamCaseView = {
  id: string;
  status: string;
  fullName: string;
  dateOfBirth: string;
  phone: string;
  address: AddressCityOnly;
  nationalId: string;
  reason: string;
  documents: DocumentMeta[];
  /** docs/06 §7 — present on case detail, absent on list rows. */
  internalNotes?: InternalNoteView[];
  allowedActions: string[];
};

export type AdminCaseView = {
  id: string;
  status: string;
  fullName: string;
  dateOfBirth: string;
  phone: string;
  address: AddressCityOnly | AddressFull;
  nationalId: string;
  reason: string;
  ownerId: string;
  assignedToId: string | null;
  documents: DocumentMeta[];
  /** docs/06 §7 — present on case detail, absent on list rows. */
  internalNotes?: InternalNoteView[];
  /** Active break-glass grant for this admin (detail only); drives banner + remask. */
  breakGlassExpiresAt?: string;
  breakGlassReason?: string;
  allowedActions: string[];
};

export type AuditEventView = {
  id: string;
  at: string;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: "ALLOW" | "DENY";
  reason: string | null;
  requestId: string;
};

export type UserView = {
  id: string;
  email: string;
  role: "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER";
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  /** Present for workforce admin list (H28). */
  mfaEnabled?: boolean;
};
