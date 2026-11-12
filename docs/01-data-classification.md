# 01 — Data Classification

**Owner:** Product Lead (requirements) · **Reviewer:** Principal Engineer · **Used by:** everyone

Classification drives every other control: what is masked, encrypted, logged, exported, and who can see it. **No new field may be added to the data model without a row in the field register below** (see [checklists/new-data-field.md](checklists/new-data-field.md)).

## Classification levels

| Level | Definition | Examples | Handling rules |
|---|---|---|---|
| **Public** | Safe for anyone | Product name, status labels | No restrictions |
| **Internal** | Business data not meant for customers | Internal notes, assignment, audit events | Staff only; may be logged by ID |
| **PII** | Identifies a person | Name, email, phone, address, DOB | Authorised roles only; never in app logs; masked in lists |
| **Sensitive / Regulated** | High harm if exposed | National ID / account number, uploaded ID, bank or medical documents | Encrypted or private storage; masked by default; reveal and download audited; never logged; never bulk-exported |
| **Secret** | Credentials | DB password, encryption key, Supabase secret key, session tokens | Only in secret store / env; never in code, logs, client bundle or tickets; rotate on exposure |

## Field register

| Entity.field | Class | Stored as | Visible to | In logs? |
|---|---|---|---|---|
| `profile.email` (copy of `auth.users.email`) | PII | Plain, unique, lower-cased | Self, Admin | User ID only |
| `profile.role`, `profile.isActive` | Internal | Plain | Self, Admin | Yes (role) |
| `auth.users` password hash | Secret | bcrypt hash, managed by Supabase Auth (`auth` schema) | Never returned; app never reads it | Never |
| Supabase session (access JWT + refresh token) | Secret | HttpOnly cookies; refresh tokens managed by Supabase Auth | Never returned in a body; not readable by JavaScript | Never |
| Supabase secret (service-role) key | Secret | Server env only | Never | Never |
| `case.fullName` | PII | Plain | Owner, assignee, admin | Never |
| `case.dateOfBirth` | PII | Date | Owner, assignee; admin year only | Never |
| `case.phone` | PII | Plain | Owner; others masked | Never |
| `case.address` | PII | Plain (JSON) | Owner; others city only | Never |
| `case.nationalIdEnc` | Sensitive | AES-256-GCM ciphertext | Reveal only, audited | Never |
| `case.nationalIdLast4` | PII | Plain | Owner, assignee, admin | Never |
| `case.reason` | PII (free text) | Plain | Owner, assignee, admin | Never |
| `caseNote.body` | Internal | Plain | Team, Admin | Never (content) |
| `document.storageKey` | Internal | Random UUID path | Server only | Doc ID only |
| `document.file` (object) | Sensitive | Private Supabase Storage bucket | Signed URL after authz | Never |
| `document.originalNameSanitised` | PII (may leak) | Sanitised string | Owner, assignee | Never |
| `auditEvent.*` | Internal | Append-only table | Admin | N/A |
| Signed download URL | Secret (short-lived) | Not stored | Requesting user only | Never |

## Retention (to confirm — Product Lead)

| Data | Proposed retention | Deletion method |
|---|---|---|
| Closed case PII + documents | 90 days after CLOSED (demo value) | Delete DB rows **and** bucket objects in one job |
| Audit events | 1 year | Archived, not edited |
| Sessions | Until expiry (Supabase Auth: 8 h timebox) + 7 days | Supabase Auth cleanup; revoked on logout, role change, deactivation |
| Application logs | 14 days | Log store retention |

## Sensitive-data questions (Product Lead to answer)

1. **Minimisation:** what is the minimum data we actually need? Can DOB be an age range? Can national ID be last-4 only?
2. **Retention:** how long is each class kept after a case closes, and how is it deleted from DB *and* storage?
3. **Access:** who at the client, at DevStitch and at each vendor can ever access production data, and with what approval?
4. **Rights:** what happens on a customer data-access or deletion request?
5. **Regulation:** which regulations would apply if this were real (e.g. HIPAA, PCI DSS, GDPR, local data-protection law), and what would each change in the design?

## Decisions log

| Date | Decision | By |
|---|---|---|
| Week 1 Mon | National ID stored encrypted + last-4 column | Product Lead, Principal Engineer |
| 2026-11-12 | Identity moves to Supabase Auth (ADR-005, Proposed): `user.passwordHash` and `session.tokenHash` replaced by Supabase-managed secrets; `users` becomes `profiles` — Product Lead to confirm | Principal Engineer (pending) |
| | | |
