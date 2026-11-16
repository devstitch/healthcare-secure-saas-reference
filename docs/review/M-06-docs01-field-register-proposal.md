# M-06 · Proposed docs/01 field-register additions (for approval)

**Status:** Proposed. Waiting for approval. `docs/01-data-classification.md` is **not** changed yet.
**Finding:** Week-1 audit M-06. `prisma/schema.prisma` has fields with no row in the docs/01 field register (rule R12).
**Count:** the audit reported 37. A field-by-field diff gives **42**: every model field without a register row, including primary keys. The difference is probably whether `id` columns are counted.

Once this is approved, the rows below go into the docs/01 *Field register* table unchanged, and the decision log gets a dated entry.

## Decisions needed (where the class differs from the schema comment)

| # | Field(s) | Schema comment today | Proposed | Why |
|---|---|---|---|---|
| D1 | `session.ip`, `auditEvent.ip` | Internal | **PII** | An IP address identifies a person or household (personal data under GDPR). It is stored for security, never shown outside admin, never in app logs. |
| D2 | `session.userAgent` | Internal | **PII** | Combined with the IP it can fingerprint a device. Kept for session review only. |
| D3 | `statusChange.reason`, `breakGlassGrant.reason` | Internal | **Internal (free text, may contain PII)** | Staff-typed text can contain names. Treated like `caseNote.body`: staff only, content never logged. |

If D1/D2 are approved, the schema comments for those fields change from `/// Internal` to `/// PII` in the same PR. That is a comment-only change with no migration.

## Rows to add

| Entity.field | Class | Stored as | Visible to | In logs? |
|---|---|---|---|---|
| `user.id` | Public (opaque) | UUID | Self, Admin; as actor ID in audit | ID only |
| `user.role` | Internal | Enum | Self, Admin | Yes (access log) |
| `user.isActive` | Internal | Boolean | Admin | Never |
| `user.createdAt` | Internal | Timestamp | Admin | Never |
| `user.lastLoginAt` | Internal | Timestamp | Admin | Never |
| `session.id` | Internal | UUID | Server only | Never |
| `session.userId` | Internal | FK | Server only | Never |
| `session.expiresAt` | Internal | Timestamp | Server only | Never |
| `session.lastSeenAt` | Internal | Timestamp | Server only | Never |
| `session.ip` | **PII** (D1) | Plain | Server only | Never |
| `session.userAgent` | **PII** (D2) | Plain | Server only | Never |
| `case.id` | Public (opaque) | UUID | Owner, assignee, admin | ID only |
| `case.ownerId` | Internal | FK | Admin (admin DTO only) | ID only (audit) |
| `case.assignedToId` | Internal | FK | Admin (admin DTO only) | ID only (audit) |
| `case.status` | Public | Enum | Owner, assignee, admin | Yes |
| `case.createdAt` | Internal | Timestamp | Server only (not in DTOs) | Never |
| `case.updatedAt` | Internal | Timestamp | Server only (not in DTOs) | Never |
| `caseNote.id` | Internal | UUID | Team, Admin | ID only |
| `caseNote.caseId` | Internal | FK | Team, Admin | ID only |
| `caseNote.authorId` | Internal | FK | Team, Admin | ID only |
| `caseNote.createdAt` | Internal | Timestamp | Team, Admin | Never |
| `statusChange.id` | Internal | UUID | Server only | Never |
| `statusChange.caseId` | Internal | FK | Server only (no endpoint returns history) | ID only |
| `statusChange.from` | Internal | Enum | Server only (no endpoint returns history) | Never |
| `statusChange.to` | Internal | Enum | Server only (no endpoint returns history) | Never |
| `statusChange.actorId` | Internal | FK | Server only | ID only |
| `statusChange.reason` | Internal, free text (D3) | Plain | Server only (the audit row stores `FROM->TO`, not the text) | Never (content) |
| `statusChange.createdAt` | Internal | Timestamp | Server only (no endpoint returns history) | Never |
| `breakGlassGrant.id` | Internal | UUID | Admin | ID only (audit) |
| `breakGlassGrant.caseId` | Internal | FK | Admin | ID only |
| `breakGlassGrant.adminId` | Internal | FK | Admin | ID only |
| `breakGlassGrant.reason` | Internal, free text (D3) | Plain | Admin (and audit reviewers) | Never (content); audit row only |
| `breakGlassGrant.expiresAt` | Internal | Timestamp | Admin | Never |
| `breakGlassGrant.createdAt` | Internal | Timestamp | Admin | Never |
| `document.id` | Public (opaque) | UUID | Owner, assignee | ID only |
| `document.caseId` | Internal | FK | Owner, assignee | ID only |
| `document.uploaderId` | Internal | FK | Server only | ID only (audit) |
| `document.mimeType` | Internal | Detected from magic bytes | Server only | Never |
| `document.sizeBytes` | Internal | Integer | Owner, assignee | Never |
| `document.sha256` | Internal | Hex digest | Server only | Never |
| `document.scanStatus` | Internal | Enum | Owner, assignee | Never |
| `document.createdAt` | Internal | Timestamp | Owner, assignee | Never |

`auditEvent.*` already has a row (Internal, append-only). If D1 is approved, add one more row: `auditEvent.ip` | **PII** | Plain | Server only (the admin audit DTO does not return it) | N/A.

## Masking (docs/06)

Checked against `src/server/dto/case-views.ts` and the admin audit DTO: non-admin roles only receive `case.id`, `case.status`, `document.id`/`sizeBytes`/`scanStatus` and the sanitised name. `ownerId`/`assignedToId` appear only in the admin view; `ip`/`userAgent` are returned by no endpoint. No docs/06 masking change is needed.
