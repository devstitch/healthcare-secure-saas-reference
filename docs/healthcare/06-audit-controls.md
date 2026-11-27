# H06 — Audit Controls (who viewed, changed, downloaded or shared)

Audit controls (164.312(b)) require mechanisms that **record and examine** activity in systems containing ePHI. Week 1 audited state changes and sensitive reads; the healthcare module audits **every access to PHI**, makes the log tamper-evident, and gives the privacy officer tools to examine it.

## 1. What is audited

| Category | Actions |
|---|---|
| Authentication | `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILURE`, `AUTH_LOGOUT`, `AUTH_SESSION_EXPIRED`, `MFA_ENROLLED`, `MFA_CHALLENGE_FAILED`, `MFA_RESET`, `STEP_UP_SUCCESS` |
| PHI read | `PHI_VIEWED` (sections: demographics, appointments, intake, notes, documents), `PHI_LISTED` (one per patient appearing in a list or search result, with the list's sections), `PATIENT_SEARCHED` (result count, query **hash** only), `INSURANCE_REVEALED`, `ACCESS_REPORT_VIEWED` |
| PHI change | `PATIENT_CREATED`, `PATIENT_UPDATED` (field names), `APPOINTMENT_*`, `INTAKE_CREATED`, `INTAKE_SUBMITTED`, `INTAKE_REVIEWED`, `INTAKE_AMENDED`, `NOTE_CREATED`, `NOTE_AMENDED` |
| Documents | `DOCUMENT_UPLOADED`, `DOCUMENT_UPLOAD_REJECTED`, `DOCUMENT_VIEWED`, `DOCUMENT_DOWNLOADED`, `DOCUMENT_SHARED`, `DOCUMENT_UNSHARED`, `DOCUMENT_INTEGRITY_FAILED` |
| Access management | `CARE_TEAM_ASSIGNED`, `CARE_TEAM_REMOVED`, `USER_ROLE_CHANGED`, `USER_DEACTIVATED` |
| Emergency access | `EMERGENCY_ACCESS_STARTED`, `EMERGENCY_ACCESS_ENDED`, `EMERGENCY_ACCESS_REVIEWED` |
| Disclosures | `VENDOR_DISCLOSURE`, `VENDOR_DISCLOSURE_BLOCKED`, `AI_SUMMARY_ACCEPTED`, `AI_SUMMARY_REJECTED` |
| Lifecycle | `RECORD_RETENTION_DELETED`, `LEGAL_HOLD_SET`, `LEGAL_HOLD_RELEASED` |
| Denials | `ACCESS_DENIED` (always, with the attempted action) |

## 2. Event shape

```
id · at · actorId · actorRole · action · resourceType · resourceId · patientId?
outcome (ALLOW|DENY) · emergency (bool) · reason? · sections[]? · fieldNames[]?
ip · userAgentHash · requestId · prevHash · hash
```

Rules:
- **No PHI values** in audit rows: no names, DOB, clinical text, search strings (hash with a keyed HMAC instead), file names.
- `patientId` on every PHI event, so access reports per patient are a single indexed query.
- Lists count as reads: a schedule page showing 20 patients writes 20 `PHI_LISTED` rows (batched in one transaction) so each patient's access report shows who saw them on a list.
- Read events are written **before** the data is returned; if the audit write fails the request fails (fail closed).
- Audit rows and disclosures are append-only at DB privilege level and protected by a hash chain.

## 3. Tamper evidence (hash chain)

```
hash_n = SHA-256( hash_{n-1} ‖ canonical_json(event_n without hash) )
```
- Events are written through one function inside a transaction with a serialising lock (advisory lock) so the chain is linear.
- `npm run audit:verify` walks the chain and reports the first broken link.
- A daily job stores the latest hash in a separate location (e.g. object storage with object lock) — an "anchor" that a DB admin cannot silently rewrite.
- The privacy-officer dashboard shows chain status: ✅ verified up to event N at time T.

## 4. Examining the log

| Tool | User | Purpose |
|---|---|---|
| Audit explorer (filters: patient, actor, action, date, emergency, outcome) | Privacy officer | Investigations |
| **Patient access report** (all access events for one patient) | Privacy officer; patient sees own version (role + display name + action + date) | "Who looked at my record?" |
| **Emergency access review queue** | Privacy officer | Mark each grant appropriate/inappropriate with notes |
| Alerts | Privacy officer + security | Unusual patterns (below) |

Alert rules (Week 2 baseline):
- More than 30 distinct patients viewed (`PHI_VIEWED`) by one user in an hour. (`PHI_LISTED` from routine schedule pages is excluded from this rule and reviewed in aggregate.)
- Any `EMERGENCY_ACCESS_STARTED` (notification) and > 2 per user per week (alert).
- An emergency grant still `PENDING` review 72 hours after it started (`EMERGENCY_REVIEW_OVERDUE`, once per grant; D-08).
- `ACCESS_DENIED` > 10 in 10 minutes for one user.
- Access to a patient record whose `userId` shares the actor's surname/email domain (stretch: "VIP/self-family" heuristic).
- Audit chain verification failure.

## 5. Retention of audit data

Audit events are kept for the retention period agreed with the client (default placeholder: 6 years) and are excluded from normal record deletion. HIPAA requires that documentation required by the Security Rule is retained for six years (45 CFR 164.316(b)(2)); whether audit logs fall under the client's documentation policy is a compliance decision.
