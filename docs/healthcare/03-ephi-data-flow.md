# H03 — ePHI Data Flow & Trust Boundaries

This is the Friday diagram: **where ePHI enters, moves, is stored, is accessed, and leaves** SecureFlow.

## 1. Healthcare data-flow diagram

```mermaid
flowchart LR
  subgraph TB1["TB1 · Untrusted clients"]
    PP["Patient portal<br/>(browser)"]
    SW["Staff workstation<br/>(front desk · clinician · admin · privacy officer)"]
  end
  subgraph TB2["TB2 · SecureFlow (Next.js server, trusted)"]
    MW["middleware.ts<br/>headers · CSP · request ID"]
    API["Route Handlers /api/*<br/>withApi(): authN+MFA · Origin · validation"]
    POL["Policy v2<br/>role + care team + category + emergency"]
    SVC["Services · DTO views<br/>minimum necessary"]
    AUD["Audit v2<br/>hash-chained PHI access log"]
    CRY["Field crypto<br/>AES-256-GCM keyring"]
    VGW["Vendor gateway<br/>minimise · BAA gate · disclosure log"]
  end
  subgraph TB3["TB3 · Data stores (cloud, BAA required)"]
    DB[("PostgreSQL<br/>encrypted volume + field encryption")]
    S3[("Object storage<br/>private · SSE-KMS")]
    BK[("Backups<br/>encrypted · access-controlled")]
  end
  subgraph TB4["TB4 · External vendors"]
    AI["AI summary vendor<br/>BAA + zero retention required"]
    EM["Email provider<br/>no PHI in content"]
  end
  subgraph TB5["TB5 · Operations"]
    OPS["Production access<br/>break-glass, recorded"]
    LOG["Log platform<br/>redacted · no PHI"]
  end
  PP -- "E1 TLS: profile, intake, uploads" --> MW
  SW -- "E2 TLS: registration, scheduling, reviews" --> MW
  MW --> API --> POL --> SVC
  SVC --> CRY --> DB
  SVC -- "signed PUT/GET ≤ 60 s" --> S3
  SVC --> AUD --> DB
  DB --> BK
  S3 --> BK
  SVC -- "L1 minimised clinical text" --> VGW -- "TLS" --> AI
  SVC -- "L2 reminder without PHI" --> EM
  SVC -- "DTO only (TB2→TB1)" --> PP & SW
  API -. "redacted events" .-> LOG
  OPS -. "time-boxed, audited" .-> DB
```

## 2. Lifecycle of ePHI

| Stage | Where | Data | Controls |
|---|---|---|---|
| **Enters** | E1 patient portal (profile, intake, uploads); E2 staff entry (registration, scheduling, notes, scanned docs) | Identifiers, clinical, documents | TLS 1.2+, HSTS, auth + MFA (staff), Origin check, strict schemas, file inspection |
| **Moves** | Browser ↔ server; server ↔ DB/storage; server → vendor; Server Component → Client Component props | All | TLS everywhere (DB `sslmode=verify-full`, HTTPS storage/vendor), DTO-only props, no PHI in URLs |
| **Stored** | PostgreSQL, object storage, backups | All | Volume/managed encryption, field encryption (clinical, insurance, emergency contact, notes, AI summaries), SSE-KMS for objects, encrypted backups, least-privilege DB user |
| **Accessed** | Role-specific views and lists; documents via signed URLs; emergency access | Per minimum necessary table | Policy v2, care-team ABAC, category rules, step-up, emergency access with review, **audit on every view and every list/search result** |
| **Leaves** | L1 AI vendor; L2 email reminders; patient download; exports; backups to cloud | Minimised | BAA gate, payload minimisation, disclosure log, no-PHI email templates, export audited, kill switch |
| **Destroyed** | Retention job, contract end | All | Legal hold check, DB + object deletion, backup expiry, deletion record |

## 3. Trust boundaries (additions to Week 1)

| ID | Boundary | Threats | Controls |
|---|---|---|---|
| TB1→TB2 | Patient portal / staff workstation → server | Account takeover, cross-patient IDOR, shoulder surfing | MFA for staff, care-team ABAC, 15-min staff idle logoff, privacy screen on idle |
| TB2→TB1 | Server Component → Client Component props | Over-sharing clinical data to roles that do not need it | Minimum-necessary DTOs per role; RSC payload tests |
| TB2→TB3 | Server → DB / storage / backups | Data exposure at rest, insider DB access | Field encryption, SSE, `sf_app` least privilege, production-access runbook |
| **TB2→TB4** | Server → AI vendor | PHI to a vendor without BAA, vendor retention/training, prompt injection | Vendor gateway: BAA gate, minimisation, disclosure log, zero-retention contract, output treated as untrusted draft |
| **TB2→TB4** | Server → email provider | PHI in email content or subject | No-PHI templates, link back to portal |
| **TB5** | Operators → production | Unlogged human access to ePHI | No standing access; break-glass with approval, expiry, session logging |
| TB5 | Server → log platform | PHI in logs/traces | Redaction, allowlisted fields, no request bodies |

## 4. Healthcare data flows

### HF-1 · Patient submits intake
| # | Step | Boundary | Control |
|---|---|---|---|
| 1 | Patient opens upcoming appointment, fills multi-step intake | TB1→TB2 | Auth; appointment must belong to the patient |
| 2 | `POST /api/intakes` / `PATCH` while DRAFT | TB1→TB2 | Strict schema; size limits; patient ID from session |
| 3 | Clinical JSON encrypted (AAD = intakeId), `contentHash` computed | TB2 | Field crypto |
| 4 | Submit → status SUBMITTED; version frozen; `INTAKE_SUBMITTED` audit | TB2→TB3 | Same transaction; immutable after submit |
| 5 | Front desk sees "Intake received ✓" only | TB2→TB1 | Front-desk DTO excludes clinical content |

### HF-2 · Clinician views a patient chart
| # | Step | Boundary | Control |
|---|---|---|---|
| 1 | Clinician (MFA) opens `/patients/{id}` | TB1→TB2 | Session + MFA |
| 2 | `getPatientChart(user, id)` → policy: active care-team membership or active emergency grant | TB2 | Policy v2; 404 if none |
| 3 | Decrypt clinical fields for the view | TB2 | Only in the query layer |
| 4 | `PHI_VIEWED` audit with section list (demographics, intake, documents) | TB2→TB3 | Written before data is returned |
| 5 | Clinician DTO to the page | TB2→TB1 | No fields beyond the clinician view |

### HF-3 · Document upload, view, download, share
Same pipeline as Week 1 DF-3/DF-4 plus: category rules (front desk only `ID_CARD`/`INSURANCE_CARD`), `DOCUMENT_VIEWED`/`DOCUMENT_DOWNLOADED`/`DOCUMENT_SHARED` audits, patient sees only own uploads and documents shared with them, periodic integrity job re-hashes objects.

### HF-4 · Emergency access
Clinician not on the care team enters the **exact MRN** and a reason (≥ 20 chars) → 30-minute grant → banner in UI → every view audited with `emergency=true` → privacy-officer review queue (appropriate / inappropriate) → grant ends automatically.

### HF-5 · AI intake summary (the external ePHI service)
| # | Step | Boundary | Control |
|---|---|---|---|
| 1 | Care-team clinician clicks "Summarise intake" | TB1→TB2 | Policy: care team only; feature flag on |
| 2 | Gateway checks `VENDOR_AI_ENABLED` **and** a recorded BAA reference | TB2 | Refuses with 503 + audit if not |
| 3 | Build minimised payload: clinical fields only; strip name, DOB (→ age band), contact, MRN, IDs, dates; scrub identifier patterns from free text | TB2 | Minimisation function + tests |
| 4 | Send over TLS to the vendor's BAA-covered endpoint | TB2→TB4 | Allowlisted host; timeout; no retries that duplicate data |
| 5 | Record `VendorDisclosure` (vendor, purpose, patient, field list, request ID) + audit `VENDOR_DISCLOSURE` | TB2→TB3 | Append-only |
| 6 | Store summary encrypted as DRAFT, labelled "AI-generated — verify" | TB2→TB3 | Clinician must accept/reject |
| 7 | Render summary as plain text | TB2→TB1 | Untrusted output; no HTML, no actions |

### HF-6 · Patient access report
Patient opens "Who accessed my record" → list of access events (role, staff display name, action, date) from the audit log — no content, no internal IDs.

## 5. Review checklist for any new healthcare feature

- [ ] Which ePHI enters, and through which boundary?
- [ ] Is the minimum-necessary view defined for every role?
- [ ] Is every view/change/download/share audited?
- [ ] Does any ePHI leave the system? If yes: vendor inventory row, BAA status, minimisation, disclosure log.
- [ ] Retention and deletion defined?
