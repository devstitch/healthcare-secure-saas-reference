import "server-only";

export { AUDIT_ACTIONS, type AuditActionName } from "@/server/audit/actions";
export { write, deny, type AuditWriteInput, type AuditTx } from "@/server/audit/audit";
export {
  auditRead,
  auditList,
  withAuditedPhiRead,
  type PhiActor,
  type PhiAuditOpts,
} from "@/server/audit/phi-read";
export { hashSearchTerm } from "@/server/audit/search-hmac";
export { verifyAuditChain, backfillAuditChain, type AuditVerifyResult } from "@/server/audit/verify";
export { write as writeDisclosure, type DisclosureWriteInput } from "@/server/audit/disclosures";


export {
  AUDIT_GENESIS_HASH,
  AUDIT_CHAIN_LOCK_KEY,
  canonicalJson,
  computeAuditHash,
} from "@/server/audit/canonical";
