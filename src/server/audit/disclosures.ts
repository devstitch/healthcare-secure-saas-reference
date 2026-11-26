import "server-only";

import type { Prisma, Role } from "@prisma/client";
import { write as writeAudit, type AuditTx } from "@/server/audit/audit";

export type DisclosureWriteInput = {
  vendor: string;
  purpose: string;
  patientId: string;
  intakeId?: string | null;
  fieldsSent: string[];
  payloadHash: string;
  baaReference: string;
  status: "RECORDED" | "BLOCKED";
  requestId: string;
  actorId?: string | null;
  actorRole?: Role | null;
  ip?: string | null;
};

type DisclosureTx = AuditTx & {
  vendorDisclosure: {
    create: (args: {
      data: Prisma.VendorDisclosureUncheckedCreateInput;
    }) => Promise<{ id: string }>;
  };
};

/**
 * Append-only vendor disclosure + companion audit event on the **same hash chain**.
 *
 * Choice (J20): VendorDisclosure rows are not separately hash-chained; integrity of the
 * disclosure trail is via the VENDOR_DISCLOSURE / VENDOR_DISCLOSURE_BLOCKED audit events
 * written through audit.write() in the same transaction (R19).
 *
 * Import as `import * as disclosures from "@/server/audit/disclosures"` and call
 * `disclosures.write(tx, input)`.
 */
export async function write(
  tx: DisclosureTx,
  input: DisclosureWriteInput,
): Promise<{ disclosureId: string; auditId: string }> {
  const row = await tx.vendorDisclosure.create({
    data: {
      vendor: input.vendor,
      purpose: input.purpose,
      patientId: input.patientId,
      intakeId: input.intakeId ?? null,
      fieldsSent: input.fieldsSent,
      payloadHash: input.payloadHash,
      baaReference: input.baaReference,
      status: input.status,
      requestId: input.requestId,
    },
  });

  const action = input.status === "BLOCKED" ? "VENDOR_DISCLOSURE_BLOCKED" : "VENDOR_DISCLOSURE";
  const audit = await writeAudit(tx, {
    actorId: input.actorId ?? null,
    actorRole: input.actorRole ?? null,
    action,
    resourceType: "vendor_disclosure",
    resourceId: row.id,
    patientId: input.patientId,
    outcome: input.status === "BLOCKED" ? "DENY" : "ALLOW",
    fieldNames: input.fieldsSent,
    reason: input.vendor,
    requestId: input.requestId,
    ip: input.ip ?? null,
  });

  return { disclosureId: row.id, auditId: audit.id };
}

/** Alias for callers that prefer an explicit name. */
export const writeDisclosure = write;
