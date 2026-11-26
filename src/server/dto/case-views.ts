import "server-only";

import type { Case, CaseNote, Document } from "@prisma/client";
import { allowedActionsFor } from "@/server/policy";
import type { PolicyCtx, PolicyUser } from "@/server/policy";
import type {
  AdminCaseView,
  CustomerCaseView,
  DocumentMeta,
  InternalNoteView,
  TeamCaseView,
} from "@/shared/types/dto";

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const last2 = digits.slice(-2);
  return `••• ••• •• ${last2}`;
}

function maskNationalId(last4: string): string {
  return `•••• ${last4}`;
}

function cityOnly(address: unknown): { city: string; country: string } {
  const a = address as { city?: string; country?: string };
  return { city: a.city ?? "", country: a.country ?? "" };
}

function fullAddress(address: unknown): { line1: string; city: string; country: string } {
  const a = address as { line1?: string; city?: string; country?: string };
  return { line1: a.line1 ?? "", city: a.city ?? "", country: a.country ?? "" };
}

function yearOnly(dob: Date): string {
  return String(dob.getUTCFullYear());
}

function docMeta(docs: Document[]): DocumentMeta[] {
  return docs.map((d) => ({
    id: d.id,
    name: d.originalNameSanitised,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
  }));
}

/**
 * docs/06 §7 `internalNotes`: Team (assigned) and Admin only, never Customer.
 * Present only when the notes were loaded (case detail); list rows carry none.
 */
function internalNotes(notes: CaseNote[] | undefined): { internalNotes?: InternalNoteView[] } {
  if (!notes) return {};
  return {
    internalNotes: [...notes]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt.toISOString() })),
  };
}

type CaseWithDocs = Case & { documents?: Document[]; notes?: CaseNote[] };

export function toCustomerView(user: PolicyUser, c: CaseWithDocs, ctx?: PolicyCtx): CustomerCaseView {
  return {
    id: c.id,
    status: c.status,
    fullName: c.fullName,
    dateOfBirth: c.dateOfBirth.toISOString().slice(0, 10),
    phone: c.phone,
    address: fullAddress(c.address),
    nationalId: maskNationalId(c.nationalIdLast4),
    reason: c.reason,
    documents: docMeta(c.documents ?? []),
    allowedActions: allowedActionsFor(user, c, ctx),
  };
}

export function toTeamView(user: PolicyUser, c: CaseWithDocs, ctx?: PolicyCtx): TeamCaseView {
  return {
    id: c.id,
    status: c.status,
    fullName: c.fullName,
    dateOfBirth: c.dateOfBirth.toISOString().slice(0, 10),
    phone: maskPhone(c.phone),
    address: cityOnly(c.address),
    nationalId: maskNationalId(c.nationalIdLast4),
    reason: c.reason,
    documents: docMeta(c.documents ?? []),
    ...internalNotes(c.notes),
    allowedActions: allowedActionsFor(user, c, ctx),
  };
}

export function toAdminView(
  user: PolicyUser,
  c: CaseWithDocs,
  ctx?: PolicyCtx,
): AdminCaseView {
  const bg = !!ctx?.activeBreakGlass;
  return {
    id: c.id,
    status: c.status,
    fullName: c.fullName,
    dateOfBirth: bg ? c.dateOfBirth.toISOString().slice(0, 10) : yearOnly(c.dateOfBirth),
    phone: bg ? c.phone : maskPhone(c.phone),
    address: bg ? fullAddress(c.address) : cityOnly(c.address),
    nationalId: maskNationalId(c.nationalIdLast4),
    reason: c.reason,
    ownerId: c.ownerId,
    assignedToId: c.assignedToId,
    documents: docMeta(c.documents ?? []),
    ...internalNotes(c.notes),
    ...(bg && ctx?.breakGlassExpiresAt
      ? {
          breakGlassExpiresAt: ctx.breakGlassExpiresAt,
          breakGlassReason: ctx.breakGlassReason ?? "",
        }
      : {}),
    allowedActions: allowedActionsFor(user, c, ctx),
  };
}

export function toCaseViewFor(
  user: PolicyUser,
  c: CaseWithDocs,
  ctx?: PolicyCtx,
): CustomerCaseView | TeamCaseView | AdminCaseView {
  if (user.role === "PATIENT") return toCustomerView(user, c, ctx);
  if (user.role === "CLINICIAN") return toTeamView(user, c, ctx);
  return toAdminView(user, c, ctx);
}
