# SecureFlow — Week 2: Healthcare / HIPAA Engineering (Complete Guide)

SecureFlow (a single Next.js reference app) is now used by a clinic to manage patient intake. This guide shows where PHI/ePHI enters, moves, is stored, is accessed and leaves the system, and how HIPAA Security Rule safeguards translate into engineering controls: role-based and care-team access, patient isolation, audit of sensitive actions, safe logging, private documents, restricted production access, protection in transit and at rest, vendor boundaries, retention and deletion, and security tests for unauthorized healthcare-data access.

> Engineering reference, not legal advice. Synthetic data only. Legal and compliance determinations belong to the client's privacy officer and counsel.

## Table of Contents

- **[Part A — Context, Compliance Boundary & PHI](#part-a--context-compliance-boundary--phi)**
  - [Healthcare Module Overview](#healthcare-module-overview)
  - [H00 — Healthcare Context & HIPAA Essentials](#h00--healthcare-context--hipaa-essentials)
  - [H01 — Compliance Boundary & Discovery Questions](#h01--compliance-boundary--discovery-questions)
  - [H02 — PHI Inventory & Classification](#h02--phi-inventory--classification)
- **[Part B — Healthcare Security Architecture](#part-b--healthcare-security-architecture)**
  - [H03 — ePHI Data Flow & Trust Boundaries](#h03--ephi-data-flow--trust-boundaries)
  - [H04 — Healthcare IAM & Access Control](#h04--healthcare-iam--access-control)
  - [H05 — Security Controls for ePHI](#h05--security-controls-for-ephi)
  - [H06 — Audit Controls (who viewed, changed, downloaded or shared)](#h06--audit-controls-who-viewed-changed-downloaded-or-shared)
  - [H07 — Vendor Boundaries, BAAs & the External ePHI Service](#h07--vendor-boundaries-baas--the-external-ephi-service)
  - [H08 — Production Access to Healthcare Data](#h08--production-access-to-healthcare-data)
  - [H09 — Backups, Recovery, Retention & Deletion](#h09--backups-recovery-retention--deletion)
  - [H10 — Incident & Breach Awareness and Escalation](#h10--incident--breach-awareness-and-escalation)
- **[Part C — Risk, Safeguards & Implementation Contract](#part-c--risk-safeguards--implementation-contract)**
  - [H11 — Technical Risk Analysis](#h11--technical-risk-analysis)
  - [H12 — HIPAA Safeguards → Engineering Controls → Evidence](#h12--hipaa-safeguards--engineering-controls--evidence)
  - [H13 — Healthcare API Contract & Data Model](#h13--healthcare-api-contract--data-model)
  - [H14 — Healthcare Implementation Rules (R16–R27)](#h14--healthcare-implementation-rules-r16r27)
  - [H15 — Healthcare Security Acceptance Criteria (HC-01..HC-30)](#h15--healthcare-security-acceptance-criteria-hc-01hc-30)
- **[Part D — Plan](#part-d--plan)**
  - [Week 2 Plan — Healthcare / HIPAA Engineering](#week-2-plan--healthcare--hipaa-engineering)
- **[Part E — Architecture Decision Records](#part-e--architecture-decision-records)**
  - [ADR-006: Healthcare domain model — the patient is the protected resource](#adr-006-healthcare-domain-model--the-patient-is-the-protected-resource)
  - [ADR-007: Care-team ABAC, minimum-necessary views and clinician emergency access](#adr-007-care-team-abac-minimum-necessary-views-and-clinician-emergency-access)
  - [ADR-008: Vendor gateway for the AI intake-summary service](#adr-008-vendor-gateway-for-the-ai-intake-summary-service)
  - [ADR-009: MFA for the workforce, step-up for sensitive admin actions, shorter staff sessions](#adr-009-mfa-for-the-workforce-step-up-for-sensitive-admin-actions-shorter-staff-sessions)
  - [ADR-010: Audit every PHI access in a hash-chained, append-only log](#adr-010-audit-every-phi-access-in-a-hash-chained-append-only-log)
- **[Part F — Checklists](#part-f--checklists)**
  - [Checklist — Adding a PHI Field](#checklist--adding-a-phi-field)
  - [Checklist — Vendor Review (any service that might receive PHI)](#checklist--vendor-review-any-service-that-might-receive-phi)
  - [Checklist — Production Access Request (operators)](#checklist--production-access-request-operators)
  - [Checklist — Emergency Access Review (privacy officer)](#checklist--emergency-access-review-privacy-officer)
- **[Part G — Configuration](#part-g--configuration)**

---

# Part A — Context, Compliance Boundary & PHI

## Healthcare Module Overview

Week 2 continues the Week 1 reference project with a healthcare scenario: SecureFlow is used by a clinic to manage patient intake. The goal is to **recognise healthcare-data risk and translate HIPAA requirements into practical engineering controls** — not to make legal determinations.

> Engineering reference, not legal advice. Compliance and legal decisions are listed in 01.

### Read in this order

| Doc | What it answers |
|---|---|
| 00-healthcare-context.md | Scenario; PHI vs ePHI; CE vs BA; BAAs; Minimum Necessary; Security Rule safeguards; regulatory status; primary HHS sources |
| 01-compliance-boundary-and-discovery.md | What engineering decides vs what client/legal decides; discovery questions; decision log |
| 02-phi-inventory-classification.md | Every PHI field, its class, storage, and the minimum-necessary view per role |
| 03-ephi-data-flow.md | **Where ePHI enters, moves, is stored, is accessed and leaves** — diagram, boundaries, flows HF-1..HF-6 |
| 04-access-control-iam.md | Five roles, care-team ABAC, matrix, MFA, step-up, emergency access, automatic logoff |
| 05-security-controls.md | Transmission security, encryption & keys, logging/redaction, documents, integrity, sessions |
| 06-audit-controls.md | Who viewed/changed/downloaded/shared; hash-chained audit; access reports; alerts |
| 07-vendor-boundaries-baa.md | Vendor inventory; BAA gate; the external ePHI service (AI intake summary); email without PHI |
| 08-production-access.md | No standing access; break-glass for operators; service identities |
| 09-backup-retention-deletion.md | Backups, restore tests, retention policy, legal hold, verified deletion |
| 10-incident-breach-escalation.md | Detect, contain, preserve, escalate — engineering never decides "breach" |
| 11-risk-analysis.md | Technical risk register (R-01..R-20) |
| 12-hipaa-safeguards-mapping.md | Administrative, physical, technical safeguards → controls → evidence |
| 13-api-data-model.md | Healthcare endpoints, state machines, data model, seed |
| 14-implementation-rules.md | Rules R16–R27 and PR checklist additions |
| 15-hipaa-acceptance-criteria.md | HC-01..HC-30 security tests |

Also: Week 2 plan · ADRs 005–009 · checklists: PHI field, vendor review, production access, emergency access review.

### Friday questions this module answers

| Question | Where |
|---|---|
| Where does ePHI exist in the application? | 02, 03 |
| Show the healthcare data-flow diagram | 03 §1 |
| Who can access what, and why? | 04, 02 §3 |
| How are sensitive actions auditable? | 06 |
| Can patient/role restrictions be bypassed? | 15 + QA evidence |
| Which third parties may receive ePHI? | 07 |
| Where is a BAA or client compliance decision needed? | 01, 07 |
| What is engineering vs legal/compliance? | 01 §1 |

## H00 — Healthcare Context & HIPAA Essentials

> **Engineering reference, not legal advice.** This document explains HIPAA concepts so engineers can recognise healthcare-data risk and translate requirements into controls. Whether HIPAA applies, who is a covered entity or business associate, and what a BAA must say are **legal/compliance decisions** made by the client and counsel — see 01-compliance-boundary-and-discovery.md.

### 1. The scenario

SecureFlow is now used by a **healthcare organization** (a multi-clinician outpatient clinic) to manage patient intake. The Week 1 baseline (single Next.js app, central policy, audit, redacted logs, private files, CI security checks) stays. The healthcare module adds:

| Workflow | Who uses it |
|---|---|
| Patient profile (demographics, contact, insurance, emergency contact) | Patient, front desk, care team |
| Appointments (request, schedule, check in, complete, cancel) | Patient, front desk, clinician |
| Intake information (reason for visit, symptoms, medications, allergies, history) | Patient (submits), care team (reviews) |
| Private healthcare documents (ID, insurance card, lab results, referrals, consent forms) | Patient, front desk (ID/insurance only), care team |
| Staff access limited to **assigned** patients (care team) | Clinicians |
| Administrator access (users, roles, care-team assignment — no clinical content) | Admin |
| Document viewing and download | Per role and category |
| Audit history (who viewed, changed, downloaded or shared what) | Privacy officer; patient sees own access report |
| **One external service that processes ePHI:** an AI intake-summary vendor | Clinicians request; vendor receives minimised data |

The Week 1 roles map to new ones: `CUSTOMER → PATIENT`, `TEAM → CLINICIAN`; new roles `FRONT_DESK` and `PRIVACY_OFFICER` are added (ADR-006).

### 2. Key terms

| Term | Meaning (engineering view) | In SecureFlow |
|---|---|---|
| **PHI** | Individually identifiable health information held or transmitted by a covered entity or business associate — health condition, care, or payment, linked to a person | Name + appointment, intake answers, lab results, insurance card, MRN |
| **ePHI** | PHI in electronic form — created, received, maintained or transmitted electronically. The HIPAA **Security Rule** applies to ePHI | Everything SecureFlow stores or sends about patients |
| **Covered Entity (CE)** | Health plans, clearinghouses, and providers that conduct certain electronic transactions | The clinic (our client) — *client/legal confirms* |
| **Business Associate (BA)** | A person/organization that creates, receives, maintains or transmits PHI **on behalf of** a CE | DevStitch when it hosts/operates SecureFlow for the clinic; cloud, storage, AI vendors — *client/legal confirms* |
| **Subcontractor (BA of a BA)** | A vendor that handles PHI for a BA | Cloud hosting, managed DB, AI vendor used by DevStitch |
| **BAA** | Contract required before a BA (or subcontractor) handles PHI; sets permitted uses, safeguards, breach reporting | Must exist for every vendor in the PHI path — 07 |
| **Minimum Necessary** | Use/disclose/request only the PHI needed for the purpose; limit workforce access by role | Role views, category restrictions, vendor payload minimisation |
| **De-identified data** | Not PHI if de-identified by **Safe Harbor** (remove 18 identifier types and no actual knowledge of re-identification) or **Expert Determination** | Not used in Week 2; vendor payloads are *minimised*, not de-identified |
| **Unsecured PHI** | PHI not rendered unusable/unreadable/indecipherable (e.g. by encryption per HHS guidance) — drives breach-notification analysis | Why encryption at rest/in transit matters beyond "good practice" |

Notes worth remembering:
- Removing *parts* of identifiers (initials, last four digits) does **not** meet Safe Harbor; HHS guidance treats derivatives of listed identifiers as identifiers. Masked values such as `•••• 4417` are therefore still PHI.
- A cloud provider that stores only **encrypted** ePHI and has no key is **still a business associate** according to HHS ("no-view services"). Encryption reduces risk; it does not remove the BAA requirement.

### 3. HIPAA rules that shape engineering

| Rule | What it means for us |
|---|---|
| **Privacy Rule** | Permitted uses/disclosures, Minimum Necessary, patient rights (e.g. access). Drives role views and vendor payloads |
| **Security Rule** (45 CFR Part 164 Subpart C) | Risk-based, technology-neutral safeguards for ePHI: **administrative**, **physical**, **technical** |
| **Breach Notification Rule** | What happens after unauthorised access to unsecured PHI; engineers detect and escalate, compliance decides |

#### Security Rule technical safeguards (45 CFR 164.312)

| Standard | Key implementation specs | SecureFlow controls |
|---|---|---|
| **Access control** | Unique user ID (R), emergency access procedure (R), automatic logoff (A), encryption/decryption (A) | Per-user accounts, care-team ABAC, emergency access, 15-min staff idle logoff, field encryption |
| **Audit controls** | Record and examine activity in systems containing ePHI | PHI access audit events, hash-chained log, privacy-officer review |
| **Integrity** | Protect ePHI from improper alteration/destruction; mechanism to corroborate it | Immutable intake versions, hashes, optimistic locking, audit chain verify |
| **Person or entity authentication** | Verify identity of the person/entity seeking access | Passwords + TOTP MFA for workforce, step-up for admin actions |
| **Transmission security** | Guard ePHI in transit; integrity controls (A), encryption (A) | TLS everywhere incl. DB/storage/vendor, HSTS, no PHI in URLs |

(R) = required, (A) = addressable. **Addressable is not optional**: the organisation must assess it and implement it, implement an equivalent alternative, or document why it is not reasonable. In SecureFlow we implement all addressable technical specifications.

Administrative safeguards (risk analysis, workforce security, training, incident procedures, contingency plans, BA contracts) and physical safeguards (facility, workstation, device/media) are mostly organisational; 12-hipaa-safeguards-mapping.md shows which parts engineering supports.

### 4. Regulatory status to keep in mind

- HHS/OCR published a **proposed** overhaul of the Security Rule in January 2025 (NPRM). As of mid-2026 the final action was moved to a projected **July 2027**, and the **current Security Rule remains in force**. Track it, but design to the current rule; many proposed items (MFA, encryption, asset inventory, network maps) are already in this design as good practice.
- Breach notification timelines (for context only — compliance owns them): individual notice without unreasonable delay and no later than 60 days after discovery; a BA notifies the CE no later than 60 days; HHS (and media for >500 residents of a state/jurisdiction) as specified by the rule.

### 5. Primary references (use these, not AI summaries)

- HHS — Summary of the HIPAA Security Rule: https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html
- eCFR — 45 CFR 164.312 Technical safeguards: https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-C/section-164.312
- HHS — Guidance on Risk Analysis: https://www.hhs.gov/hipaa/for-professionals/security/guidance/guidance-risk-analysis/index.html
- HHS — Minimum Necessary Requirement: https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/minimum-necessary-requirement/index.html
- HHS — Guidance on HIPAA & Cloud Computing: https://www.hhs.gov/hipaa/for-professionals/special-topics/cloud-computing/index.html
- HHS — De-identification guidance: https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html
- HHS — Breach Notification Rule: https://www.hhs.gov/hipaa/for-professionals/breach-notification/index.html
- HHS — Business Associates: https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/business-associates/index.html
- HHS — HIPAA regulatory initiatives (Security Rule NPRM status): https://www.hhs.gov/hipaa/for-professionals/regulatory-initiatives/index.html

## H01 — Compliance Boundary & Discovery Questions

The team's job is to **implement engineering controls**. Deciding whether something is legally required, whether a disclosure is permitted, or whether an incident is a reportable breach belongs to the **client's privacy/compliance function and counsel**. This document keeps those two things separate.

### 1. Who decides what

| Topic | Engineering decides / does | Client / legal / compliance decides |
|---|---|---|
| HIPAA applicability | Assume PHI and design for it | Whether the client is a CE; whether DevStitch is a BA |
| BAAs | Block vendors with no recorded BAA (config gate); keep the vendor inventory current | Whether a BAA is required, its terms, signing it |
| Minimum Necessary | Implement role views, category limits, payload minimisation | The policy: which workforce roles need which data |
| Retention | Configurable retention, legal hold, verified deletion | Retention periods (state law, medical-record rules, contracts) |
| Patient rights (access, amendment, accounting) | Provide data export and access-report features | Process, timelines, what must be included |
| Emergency access | Build the mechanism, auditing, review queue | Who may use it and when; disciplinary follow-up |
| Incidents | Detect, contain, preserve evidence, escalate within the agreed time | Breach determination, notifications, regulators |
| Vendors (AI, email, analytics) | Technical review, data-flow minimisation, kill switch | Approval, contract, BAA, risk acceptance |
| Risk analysis | Technical risk register and controls | Enterprise risk analysis ownership and acceptance |

Every open item that needs a non-engineering decision is logged in the decision log below. Engineers never "decide" a compliance question in code comments, tickets or chat.

### 2. Discovery questions for the client (product owner runs these)

#### Roles in the arrangement
1. Is your organisation a HIPAA covered entity? Which entity (legal name) will sign agreements?
2. Will DevStitch host, operate or support the system (making it a business associate), or only build software you host?
3. Which of your staff roles need access, and to which data (front desk, clinicians, billing, admins, privacy officer)?

#### Data
4. Which data will the product handle (demographics, insurance, clinical intake, lab results, imaging, notes)? Any **especially sensitive** categories — substance-use treatment records (42 CFR Part 2), behavioural health, reproductive health, HIV, genetic data, minors?
5. Where does the data come from (patient portal, staff entry, EHR integration, fax/scan) and where must it go (EHR, billing, labs)?
6. What is the minimum each role needs? Can any data be omitted entirely?

#### Vendors and BAAs
7. Which vendors are you already under BAA with (cloud, email, SMS, telehealth)? Do you require us to use them?
8. Are AI/LLM services acceptable? Under which conditions (BAA, zero data retention, region, no training)?
9. Are analytics, session replay or error-tracking tools allowed on authenticated pages? (Our default: **no** on any page that displays PHI.)

#### Access and operations
10. Who approves production data access, for how long, and how is it recorded?
11. What are your expectations for MFA, session timeout, and emergency ("break-glass") access?
12. Who is the privacy officer / security officer we escalate to? What is the contact path out of hours?

#### Retention, backups, deletion
13. How long must each record type be kept? Do legal holds apply?
14. What are your recovery-time and recovery-point expectations? How often should restores be tested?
15. What happens to data when the contract ends (return, deletion, certification)?

#### Incidents
16. Within how many hours must we notify you of a suspected security incident (as written in the BAA)?
17. What information do you need in the first notice?

#### Patient-facing
18. Should patients see who accessed their record? Download their data? Request amendments in-app?
19. Are email/SMS reminders allowed, and what may they contain?

### 3. Decision log (fill during discovery)

| # | Question | Decision | Decided by (role) | Date | Engineering impact |
|---|---|---|---|---|---|
| D-01 | Is an AI intake-summary vendor allowed? | *pending* | Client privacy officer | | Feature flag stays off until BAA recorded |
| D-02 | Staff idle timeout | *pending* (default 15 min) | Client security officer | | Config `STAFF_IDLE_TIMEOUT_MIN` |
| D-03 | Retention for intake records | *pending* | Client counsel | | Retention policy table |
| D-04 | Email reminders content | *pending* (default: no PHI) | Client privacy officer | | Template |
| D-05 | Incident notice window to client | *pending* | Client + DevStitch contract | | Runbook SLA |

### 4. Language rules

- Write "this control **supports** the access-control standard", not "this makes us HIPAA compliant".
- Write "**potential** incident — escalated for determination", not "breach" or "not a breach".
- Never state that a vendor is "HIPAA compliant"; state whether a BAA is **recorded** and what data flows to it.

## H02 — PHI Inventory & Classification

Week 1 classes still apply. The healthcare module adds a sub-classification for health data and a **minimum-necessary view per role**. No field may be added without a row here (checklists/phi-field.md).

### 1. Classes

| Class | Definition | Handling |
|---|---|---|
| **PHI-Identifier** | Directly identifies the patient (name, DOB, contact, MRN, insurance ID, address) | Role views only; never in logs, URLs, emails, analytics, vendor payloads |
| **PHI-Clinical** | Health condition, care, symptoms, medications, results, notes | Field-level encryption; care team only; audited on every view |
| **PHI-Document** | Uploaded files about the patient | Private bucket; category-restricted; audited view/download/share |
| **PHI-Operational** | Appointment times, visit type, status linked to a patient | Front desk + care team; audited on change |
| **PHI-Audit** | Audit events that reference a patient | Privacy officer; append-only, hash-chained |
| Internal / Secret | As Week 1 | As Week 1 |

Even a masked value (`•••• 4417`), the fact of an appointment, or an email address tied to a clinic can be PHI. Treat it as PHI unless compliance says otherwise.

### 2. Field register (healthcare)

| Entity.field | Class | Stored as | Logged? |
|---|---|---|---|
| `patient.mrn` | PHI-Identifier | Plain, generated `MRN-TEST-######` in non-prod | ID only (internal UUID preferred) |
| `patient.legalName` | PHI-Identifier | Plain | Never |
| `patient.dateOfBirth` | PHI-Identifier | Date | Never |
| `patient.phone`, `patient.email`, `patient.address` | PHI-Identifier | Plain | Never |
| `patient.insuranceMemberIdEnc` / `insuranceMemberIdLast4` | PHI-Identifier (high) | AES-256-GCM + last-4 | Never |
| `patient.emergencyContact` | PHI-Identifier (third party) | Encrypted JSON | Never |
| `appointment.scheduledAt`, `visitType`, `status` | PHI-Operational | Plain | IDs + status only |
| `intakeForm.clinicalEnc` (reason, symptoms, medications, allergies, history) | PHI-Clinical | AES-256-GCM JSON, AAD = intakeId | Never |
| `intakeForm.contentHash` | Internal | SHA-256 of canonical clinical JSON | Allowed |
| `clinicalNote.bodyEnc` | PHI-Clinical | AES-256-GCM | Never |
| `aiSummary.summaryEnc` | PHI-Clinical (machine-generated) | AES-256-GCM | Never |
| `clinicalDocument.*` object | PHI-Document | Private bucket, SSE, random key | Doc ID only |
| `clinicalDocument.category` | PHI-Operational | Enum | Allowed |
| `clinicalDocument.originalNameSanitised` | PHI-Identifier (may contain names) | Sanitised string | Never |
| `auditEvent.*` | PHI-Audit | Append-only, hash-chained | N/A |
| `vendorDisclosure.*` | PHI-Audit | Append-only | N/A |
| `emergencyAccessGrant.reason` | PHI-Audit | Plain | Never |

### 3. Minimum necessary — what each role sees

| Data | Patient (self) | Front desk | Clinician (care team) | Clinician (not on team) | Admin | Privacy officer |
|---|---|---|---|---|---|---|
| Name, MRN | ✔ | ✔ | ✔ | Emergency access only | ✔ (to assign) | ✔ (in audit) |
| DOB | ✔ | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Contact, address | ✔ | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Insurance member ID | Last-4 | Last-4 (+ reveal w/ reason) | Last-4 | ✘ | ✘ | ✘ |
| Emergency contact | ✔ | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Appointments | Own | All (scheduling) | Own patients + own schedule | ✘ | ✘ | ✘ |
| Intake clinical content | Own (submit, view) | **Status only** | ✔ (review) | Emergency only | ✘ | ✘ |
| Documents: ID / insurance card | Own | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Documents: clinical (lab, referral, imaging, consent) | Own uploads + shared with patient | ✘ | ✔ | Emergency only | ✘ | ✘ |
| Clinical notes | ✘ (Week 2) | ✘ | ✔ | Emergency only | ✘ | ✘ |
| AI summary | ✘ | ✘ | ✔ (request, review) | ✘ | ✘ | ✘ |
| Audit: PHI access events | Own access report (who/when, no content) | ✘ | ✘ | ✘ | ✘ (security events only) | ✔ |

The client's privacy officer must approve this table (decision log D-xx). HHS guidance lets a covered entity give treating providers access to the whole record for treatment through role-based policies; the table above reflects that for the care team.

### 4. Where PHI must never appear

URLs and query strings · page titles · browser storage · client bundles · application logs · error trackers · analytics · email/SMS bodies (default) · CI logs · screenshots in the repo · Git history · support tickets · AI prompts **except** the approved, minimised vendor payload.


---

# Part B — Healthcare Security Architecture

## H03 — ePHI Data Flow & Trust Boundaries

This is the Friday diagram: **where ePHI enters, moves, is stored, is accessed, and leaves** SecureFlow.

### 1. Healthcare data-flow diagram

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

### 2. Lifecycle of ePHI

| Stage | Where | Data | Controls |
|---|---|---|---|
| **Enters** | E1 patient portal (profile, intake, uploads); E2 staff entry (registration, scheduling, notes, scanned docs) | Identifiers, clinical, documents | TLS 1.2+, HSTS, auth + MFA (staff), Origin check, strict schemas, file inspection |
| **Moves** | Browser ↔ server; server ↔ DB/storage; server → vendor; Server Component → Client Component props | All | TLS everywhere (DB `sslmode=verify-full`, HTTPS storage/vendor), DTO-only props, no PHI in URLs |
| **Stored** | PostgreSQL, object storage, backups | All | Volume/managed encryption, field encryption (clinical, insurance, emergency contact, notes, AI summaries), SSE-KMS for objects, encrypted backups, least-privilege DB user |
| **Accessed** | Role-specific views and lists; documents via signed URLs; emergency access | Per minimum necessary table | Policy v2, care-team ABAC, category rules, step-up, emergency access with review, **audit on every view and every list/search result** |
| **Leaves** | L1 AI vendor; L2 email reminders; patient download; exports; backups to cloud | Minimised | BAA gate, payload minimisation, disclosure log, no-PHI email templates, export audited, kill switch |
| **Destroyed** | Retention job, contract end | All | Legal hold check, DB + object deletion, backup expiry, deletion record |

### 3. Trust boundaries (additions to Week 1)

| ID | Boundary | Threats | Controls |
|---|---|---|---|
| TB1→TB2 | Patient portal / staff workstation → server | Account takeover, cross-patient IDOR, shoulder surfing | MFA for staff, care-team ABAC, 15-min staff idle logoff, privacy screen on idle |
| TB2→TB1 | Server Component → Client Component props | Over-sharing clinical data to roles that do not need it | Minimum-necessary DTOs per role; RSC payload tests |
| TB2→TB3 | Server → DB / storage / backups | Data exposure at rest, insider DB access | Field encryption, SSE, `sf_app` least privilege, production-access runbook |
| **TB2→TB4** | Server → AI vendor | PHI to a vendor without BAA, vendor retention/training, prompt injection | Vendor gateway: BAA gate, minimisation, disclosure log, zero-retention contract, output treated as untrusted draft |
| **TB2→TB4** | Server → email provider | PHI in email content or subject | No-PHI templates, link back to portal |
| **TB5** | Operators → production | Unlogged human access to ePHI | No standing access; break-glass with approval, expiry, session logging |
| TB5 | Server → log platform | PHI in logs/traces | Redaction, allowlisted fields, no request bodies |

### 4. Healthcare data flows

#### HF-1 · Patient submits intake
| # | Step | Boundary | Control |
|---|---|---|---|
| 1 | Patient opens upcoming appointment, fills multi-step intake | TB1→TB2 | Auth; appointment must belong to the patient |
| 2 | `POST /api/intakes` / `PATCH` while DRAFT | TB1→TB2 | Strict schema; size limits; patient ID from session |
| 3 | Clinical JSON encrypted (AAD = intakeId), `contentHash` computed | TB2 | Field crypto |
| 4 | Submit → status SUBMITTED; version frozen; `INTAKE_SUBMITTED` audit | TB2→TB3 | Same transaction; immutable after submit |
| 5 | Front desk sees "Intake received ✓" only | TB2→TB1 | Front-desk DTO excludes clinical content |

#### HF-2 · Clinician views a patient chart
| # | Step | Boundary | Control |
|---|---|---|---|
| 1 | Clinician (MFA) opens `/patients/{id}` | TB1→TB2 | Session + MFA |
| 2 | `getPatientChart(user, id)` → policy: active care-team membership or active emergency grant | TB2 | Policy v2; 404 if none |
| 3 | Decrypt clinical fields for the view | TB2 | Only in the query layer |
| 4 | `PHI_VIEWED` audit with section list (demographics, intake, documents) | TB2→TB3 | Written before data is returned |
| 5 | Clinician DTO to the page | TB2→TB1 | No fields beyond the clinician view |

#### HF-3 · Document upload, view, download, share
Same pipeline as Week 1 DF-3/DF-4 plus: category rules (front desk only `ID_CARD`/`INSURANCE_CARD`), `DOCUMENT_VIEWED`/`DOCUMENT_DOWNLOADED`/`DOCUMENT_SHARED` audits, patient sees only own uploads and documents shared with them, periodic integrity job re-hashes objects.

#### HF-4 · Emergency access
Clinician not on the care team enters the **exact MRN** and a reason (≥ 20 chars) → 30-minute grant → banner in UI → every view audited with `emergency=true` → privacy-officer review queue (appropriate / inappropriate) → grant ends automatically.

#### HF-5 · AI intake summary (the external ePHI service)
| # | Step | Boundary | Control |
|---|---|---|---|
| 1 | Care-team clinician clicks "Summarise intake" | TB1→TB2 | Policy: care team only; feature flag on |
| 2 | Gateway checks `VENDOR_AI_ENABLED` **and** a recorded BAA reference | TB2 | Refuses with 503 + audit if not |
| 3 | Build minimised payload: clinical fields only; strip name, DOB (→ age band), contact, MRN, IDs, dates; scrub identifier patterns from free text | TB2 | Minimisation function + tests |
| 4 | Send over TLS to the vendor's BAA-covered endpoint | TB2→TB4 | Allowlisted host; timeout; no retries that duplicate data |
| 5 | Record `VendorDisclosure` (vendor, purpose, patient, field list, request ID) + audit `VENDOR_DISCLOSURE` | TB2→TB3 | Append-only |
| 6 | Store summary encrypted as DRAFT, labelled "AI-generated — verify" | TB2→TB3 | Clinician must accept/reject |
| 7 | Render summary as plain text | TB2→TB1 | Untrusted output; no HTML, no actions |

#### HF-6 · Patient access report
Patient opens "Who accessed my record" → list of access events (role, staff display name, action, date) from the audit log — no content, no internal IDs.

### 5. Review checklist for any new healthcare feature

- [ ] Which ePHI enters, and through which boundary?
- [ ] Is the minimum-necessary view defined for every role?
- [ ] Is every view/change/download/share audited?
- [ ] Does any ePHI leave the system? If yes: vendor inventory row, BAA status, minimisation, disclosure log.
- [ ] Retention and deletion defined?

## H04 — Healthcare IAM & Access Control

Policy v2 extends Week 1's central `can()` with healthcare attributes. Everything in Week 1 06-access-control.md still applies (404 vs 403, scoped queries, owner from session, deny by default).

### 1. Roles

| Role | Workforce? | Purpose | MFA |
|---|---|---|---|
| `PATIENT` | No | Own profile, appointments, intake, documents, access report | Optional (offered) |
| `FRONT_DESK` | Yes | Registration, demographics, scheduling, check-in, ID/insurance documents | **Required** |
| `CLINICIAN` | Yes | Care for **assigned** patients: chart, intake review, notes, documents, AI summary | **Required** |
| `ADMIN` | Yes | Users, roles, care-team assignment, system security events. **No clinical content** | **Required** + step-up |
| `PRIVACY_OFFICER` | Yes | PHI access audit, access reports, emergency-access review. **No clinical content** | **Required** |

Unique user identification: every person has their own account; no shared logins; service accounts are separate and non-interactive.

### 2. Attributes used by the policy

| Attribute | Source |
|---|---|
| `user.role`, `user.mfaVerifiedAt` | Session |
| `careTeam(user, patient)` | Active `CareTeamMember` row (`active = true`, within `startsAt..endsAt`) |
| `emergency(user, patient)` | Active `EmergencyAccessGrant` |
| `patient.userId == user.id` | Patient self |
| `document.category` | `ID_CARD`, `INSURANCE_CARD`, `LAB_RESULT`, `REFERRAL`, `IMAGING_REPORT`, `CONSENT`, `OTHER_CLINICAL` |
| `document.sharedWithPatient` | Boolean |
| `intake.status`, `appointment.status` | Record |

### 3. Action catalogue (additions)

```
patient:read:demographics   patient:update:demographics   patient:search   patient:create
patient:reveal:insurance    patient:read:clinical
appointment:list   appointment:create   appointment:update   appointment:checkin   appointment:cancel
intake:create   intake:update   intake:submit   intake:read   intake:review   intake:amend
note:create   note:read
document:upload   document:list   document:view   document:download   document:share
ai:summarise   ai:review
careteam:assign   careteam:remove
emergency:request   emergency:review
audit:read:phi   audit:read:security   accessreport:read:self   accessreport:read:any
user:manage   mfa:reset
```

### 4. Access matrix

| Action | Patient | Front desk | Clinician (team) | Clinician (other) | Admin | Privacy officer |
|---|---|---|---|---|---|---|
| Demographics read | Self | ✔ | ✔ | Emergency | Name+MRN | Name+MRN |
| Demographics update | Self (contact only) | ✔ | ✘ | ✘ | ✘ | ✘ |
| Patient search | ✘ | ✔ (minimal results) | Own patients | Exact MRN → emergency | Name+MRN | ✔ (audit lookup) |
| Insurance reveal | ✘ (last-4) | ✔ + reason | ✘ | ✘ | ✘ | ✘ |
| Appointments | Own: request, cancel | All: create, update, check-in, cancel | Own patients: read, complete | ✘ | ✘ | ✘ |
| Intake create/update/submit | Own (DRAFT) | ✘ | ✘ | ✘ | ✘ | ✘ |
| Intake read clinical | Own | ✘ (status only) | ✔ | Emergency | ✘ | ✘ |
| Intake review / amend | ✘ | ✘ | ✔ | ✘ | ✘ | ✘ |
| Notes create/read | ✘ | ✘ | ✔ | Emergency (read) | ✘ | ✘ |
| Document upload | Own | ID/insurance only | ✔ | ✘ | ✘ | ✘ |
| Document view/download | Own uploads + shared | ID/insurance only | ✔ | Emergency | ✘ | ✘ |
| Document share with patient | ✘ | ✘ | ✔ | ✘ | ✘ | ✘ |
| AI summarise / review | ✘ | ✘ | ✔ | ✘ | ✘ | ✘ |
| Care-team assign/remove | ✘ | ✘ | ✘ | ✘ | ✔ | ✘ |
| Emergency access request | ✘ | ✘ | — | ✔ | ✘ | ✘ |
| Emergency access review | ✘ | ✘ | ✘ | ✘ | ✘ | ✔ |
| Audit PHI events | Own access report | ✘ | ✘ | ✘ | ✘ | ✔ |
| Audit security events | ✘ | ✘ | ✘ | ✘ | ✔ | ✔ |
| Users / roles / MFA reset | ✘ | ✘ | ✘ | ✘ | ✔ (step-up; not self) | ✘ |

### 5. Rules

1. **Care team decides clinical access.** Clinicians see only patients with an active care-team row. Lists are scoped in the query (`WHERE EXISTS careTeam…`), never filtered after loading.
2. **404 for invisible patients**, including in search results and direct URLs — the same Not Found as a missing record.
3. **Category rules for documents** are part of `can()`, not UI logic.
4. **Admins administer, they do not treat.** Admin and privacy-officer DTOs never contain clinical content, DOB, contact or documents. Admin break-glass from Week 1 is **replaced** by clinician emergency access; admins cannot read clinical data at all.
5. **Emergency access** (164.312(a)(2)(ii)): clinician not on the team, exact MRN, reason ≥ 20 chars, 30 minutes, one active grant per user+patient, banner in UI, every access flagged, mandatory privacy-officer review within the agreed time. Repeated use triggers an alert.
6. **MFA** for every workforce role: TOTP (RFC 6238), secrets encrypted, recovery codes hashed. Sessions created without a completed MFA challenge can only reach `/api/auth/mfa/*`.
7. **Step-up re-authentication** (password + TOTP within the last 5 minutes) for: role change, MFA reset, care-team assignment, user deactivation.
8. **Automatic logoff**: workforce idle 15 minutes, absolute 8 hours; patients idle 30 minutes. UI blurs PHI after 2 minutes of inactivity on staff screens (privacy screen) and re-shows on interaction.
9. **Access changes take effect immediately**: removing a care-team member or changing a role invalidates relevant sessions/caches; next request is denied.
10. **No shared or generic accounts**; service-to-service calls use separate credentials with the narrowest scope.

### 6. Policy sketch

```ts
// src/server/policy/healthcare.ts
export function canHealth(user: PolicyUser, action: HealthAction, r: HealthResource, ctx: HealthCtx): boolean {
  const onTeam    = ctx.careTeamActive;          // loaded by query, not trusted from client
  const emergency = ctx.emergencyActive;
  switch (action) {
    case "patient:read:clinical":
    case "intake:read":
    case "note:read":
      return (user.role === "CLINICIAN" && (onTeam || emergency))
          || (user.role === "PATIENT" && r.patientUserId === user.id && action === "intake:read");
    case "document:view":
    case "document:download":
      if (user.role === "PATIENT")    return r.patientUserId === user.id && (r.uploadedBySelf || r.sharedWithPatient);
      if (user.role === "FRONT_DESK") return ["ID_CARD", "INSURANCE_CARD"].includes(r.category!);
      if (user.role === "CLINICIAN")  return onTeam || emergency;
      return false;
    case "ai:summarise":
      return user.role === "CLINICIAN" && onTeam && ctx.vendorAiAllowed;
    // … every action in §3, default false
    default:
      return false;
  }
}
```

Decision record: ADR-007

## H05 — Security Controls for ePHI

Transmission security, encryption and storage, logging/redaction, document handling, integrity and session controls. Week 1 09-security-approach.md still applies; this document lists what changes for ePHI.

### 1. Transmission security (164.312(e))

| Path | Requirement |
|---|---|
| Browser ↔ app | HTTPS only, TLS 1.2+ (1.3 preferred), HSTS `max-age=31536000; includeSubDomains`, no mixed content |
| App ↔ PostgreSQL | TLS with certificate verification (`sslmode=verify-full`) outside local dev |
| App ↔ object storage | HTTPS endpoints only; bucket policy denies non-TLS requests (`aws:SecureTransport=false`) |
| App ↔ AI vendor | HTTPS to an **allowlisted host**; certificate validation on; no proxy that terminates TLS outside our control |
| App ↔ email provider | HTTPS API; content contains no PHI by design |
| Signed URLs | HTTPS only, ≤ 60 s, `Content-Disposition: attachment` |
| URLs and query strings | **Never** contain PHI (names, DOB, MRN, search terms). Search uses POST bodies; IDs are UUIDs |

Config check at boot: outside development, the app refuses to start if `DATABASE_URL` lacks `sslmode=verify-full` or `S3_ENDPOINT`/`VENDOR_AI_BASE_URL` is not `https://`.

### 2. Encryption at rest & key management (164.312(a)(2)(iv))

| Layer | Control |
|---|---|
| Disk / managed DB | Provider storage encryption enabled (KMS-managed keys) |
| Object storage | SSE-KMS default encryption; bucket private; versioning on; public access blocked |
| Application field encryption | AES-256-GCM for `insuranceMemberId`, `emergencyContact`, `intakeForm.clinicalEnc`, `clinicalNote.bodyEnc`, `aiSummary.summaryEnc`; AAD = record ID; keyring with versions |
| Keys | Separate key per environment; stored in a secret manager/KMS, never in the DB, repo, images or logs; decryption tools kept separate from data |
| Rotation | New key version for new writes; background re-encryption job; old version removed after re-encryption |
| Backups | Encrypted with separate keys; access restricted to the operations role |
| Local dev | Synthetic data only; local keys generated per developer |

Encryption matters beyond good practice: whether PHI was encrypted per HHS guidance affects breach analysis (secured vs unsecured PHI). Compliance makes that determination; engineering makes sure encryption is real and verifiable.

### 3. Logging & redaction

Week 1 rules plus:
- Healthcare redaction paths: `*.legalName`, `*.mrn`, `*.insuranceMemberId`, `*.emergencyContact`, `*.clinical`, `*.reasonForVisit`, `*.symptoms`, `*.medications`, `*.allergies`, `*.history`, `*.body`, `*.summary`, `*.searchQuery`.
- Log patient references by **internal UUID only**, never MRN or name.
- Error trackers and APM: request bodies, query strings, cookies and headers disabled; breadcrumbs off on PHI pages.
- No analytics, session replay or third-party scripts on any authenticated page.
- Canary test extends to healthcare canaries (`PHI-CANARY-NAME`, `PHI-CANARY-MED-7731`, `MRN-CANARY-000001`).

### 4. Secure document handling

| Step | Control |
|---|---|
| Upload | Category required; role/category rule; ≤ 20 MB; pdf/jpg/png magic bytes; strip EXIF from images; sanitise name; SHA-256 |
| Store | `patients/{patientId}/{uuid}` private key; SSE-KMS; object lock or versioning to resist silent overwrite |
| Scan | Malware scan port (ClamAV in this week's stretch) — download blocked until CLEAN |
| View | In-app viewer **only** for PDF/images via short-lived URL in a sandboxed `<iframe sandbox>` or `<img>` with `Content-Security-Policy: sandbox` on the object; audit `DOCUMENT_VIEWED` |
| Download | Separate action, audit `DOCUMENT_DOWNLOADED`; watermark optional (stretch) |
| Share | Clinician marks `sharedWithPatient`; audit `DOCUMENT_SHARED`; patient sees it in portal. No external share links |
| Integrity | Nightly job re-hashes objects and compares to stored SHA-256; mismatch → alert + audit `DOCUMENT_INTEGRITY_FAILED` |
| Delete | Only via retention/deletion workflow; never by a user action in Week 2 |

### 5. Data integrity (164.312(c))

| Control | Purpose |
|---|---|
| **Immutable intake versions** — after SUBMITTED a form never changes; amendments create a new version that `supersedes` the old one; both kept | No silent modification of clinical history |
| **Clinical notes are append-only** — corrections are amendment notes referencing the original | Same |
| **Content hashes** (`contentHash` on intake versions, SHA-256 on documents) | Detect alteration |
| **Optimistic locking** (`version` column) on patient and appointment updates; stale write → 409 | Prevent lost updates between front desk users |
| **Hash-chained audit log** — each event stores `prevHash` and `hash = SHA-256(prevHash ‖ canonical(event))`; `npm run audit:verify` validates the chain | Detect tampering with the audit trail |
| **DB constraints** — FKs, enums, check constraints, unique MRN | Structural integrity |
| **Least privilege** — `sf_app` cannot UPDATE/DELETE audit, disclosures, intake versions after submit (trigger) | Enforce at the database too |

### 6. Session & workstation controls

- Staff idle logoff 15 min, patient 30 min, absolute 8 h; server-side enforcement; UI warning at 13/28 minutes.
- Privacy screen: staff pages blur PHI after 2 minutes idle until mouse/keyboard input.
- `Cache-Control: no-store` on every page and API response containing PHI; logout clears client state; back button after logout shows nothing.
- Printing/exporting of charts is out of scope in Week 2 (no print views); any future export is audited.

### 7. Configuration additions

| Variable | Class | Rule |
|---|---|---|
| `FIELD_ENCRYPTION_KEYRING` | Secret | JSON map version → base64 32-byte key; current version in `FIELD_ENCRYPTION_KEY_VERSION` |
| `STAFF_IDLE_TIMEOUT_MIN` / `PATIENT_IDLE_TIMEOUT_MIN` | Config | Defaults 15 / 30 |
| `MFA_ISSUER` | Config | TOTP issuer label |
| `MFA_SECRET_KEY_VERSION` | Config | Key version used to encrypt TOTP secrets |
| `VENDOR_AI_ENABLED` | Config | Default `false` |
| `VENDOR_AI_BASE_URL` | Config | Must be `https://` and on the allowlist |
| `VENDOR_AI_API_KEY` | Secret | Scoped key |
| `VENDOR_AI_BAA_REFERENCE` | Config | Non-empty reference to the signed BAA record; required when enabled |
| `RETENTION_POLICY_PATH` | Config | Path to the retention policy file |

## H06 — Audit Controls (who viewed, changed, downloaded or shared)

Audit controls (164.312(b)) require mechanisms that **record and examine** activity in systems containing ePHI. Week 1 audited state changes and sensitive reads; the healthcare module audits **every access to PHI**, makes the log tamper-evident, and gives the privacy officer tools to examine it.

### 1. What is audited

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

### 2. Event shape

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

### 3. Tamper evidence (hash chain)

```
hash_n = SHA-256( hash_{n-1} ‖ canonical_json(event_n without hash) )
```
- Events are written through one function inside a transaction with a serialising lock (advisory lock) so the chain is linear.
- `npm run audit:verify` walks the chain and reports the first broken link.
- A daily job stores the latest hash in a separate location (e.g. object storage with object lock) — an "anchor" that a DB admin cannot silently rewrite.
- The privacy-officer dashboard shows chain status: ✅ verified up to event N at time T.

### 4. Examining the log

| Tool | User | Purpose |
|---|---|---|
| Audit explorer (filters: patient, actor, action, date, emergency, outcome) | Privacy officer | Investigations |
| **Patient access report** (all access events for one patient) | Privacy officer; patient sees own version (role + display name + action + date) | "Who looked at my record?" |
| **Emergency access review queue** | Privacy officer | Mark each grant appropriate/inappropriate with notes |
| Alerts | Privacy officer + security | Unusual patterns (below) |

Alert rules (Week 2 baseline):
- More than 30 distinct patients viewed (`PHI_VIEWED`) by one user in an hour. (`PHI_LISTED` from routine schedule pages is excluded from this rule and reviewed in aggregate.)
- Any `EMERGENCY_ACCESS_STARTED` (notification) and > 2 per user per week (alert).
- `ACCESS_DENIED` > 10 in 10 minutes for one user.
- Access to a patient record whose `userId` shares the actor's surname/email domain (stretch: "VIP/self-family" heuristic).
- Audit chain verification failure.

### 5. Retention of audit data

Audit events are kept for the retention period agreed with the client (default placeholder: 6 years) and are excluded from normal record deletion. HIPAA requires that documentation required by the Security Rule is retained for six years (45 CFR 164.316(b)(2)); whether audit logs fall under the client's documentation policy is a compliance decision.

## H07 — Vendor Boundaries, BAAs & the External ePHI Service

Any third party that creates, receives, maintains or transmits PHI on our behalf is a business associate (or subcontractor) and needs a BAA **before** PHI reaches it. HHS guidance is explicit that a cloud provider storing only encrypted ePHI without the key is still a business associate. Engineering keeps an accurate inventory and makes it technically impossible to send PHI to a vendor without a recorded BAA.

### 1. Vendor inventory

| Vendor type | Example role in SecureFlow | Receives PHI? | BAA needed? (compliance confirms) | Engineering controls |
|---|---|---|---|---|
| Cloud hosting / compute | Runs the Next.js app | Yes (in memory, disks) | Yes | Region pinned, encryption, IAM least privilege |
| Managed PostgreSQL | Stores all records | Yes | Yes | TLS verify-full, storage encryption, field encryption |
| Object storage | Documents, backups | Yes | Yes | Private, SSE-KMS, TLS-only policy |
| Backup service | Snapshots | Yes | Yes | Encrypted, restricted restore role |
| **AI summary vendor** | Summarises intake for clinicians | **Yes (minimised)** | **Yes — gate in code** | Vendor gateway (below) |
| Email provider | Appointment reminders | Designed **No** (no PHI content) — but email address + clinic sender may still be PHI | **Decision needed** (D-04) | No-PHI templates, link to portal |
| SMS provider | Not used in Week 2 | — | — | — |
| Log / monitoring platform | App logs, metrics | Designed **No** | If PHI could reach it, yes | Redaction, no bodies, canary tests |
| Error tracking | Exceptions | Designed **No** | Same | Scrubbing, no request data |
| Analytics / session replay | **Not allowed** on authenticated pages | No | — | CSP blocks third-party scripts |
| CI/CD, code hosting | Builds, tests | **No** (synthetic data only) | No | Secret scanning, no prod data |
| DNS / CDN | Static assets | No PHI if no caching of PHI pages | Usually no — confirm | `Cache-Control: no-store` on PHI pages |

A vendor not in this table must not receive any data. Adding one requires the vendor review checklist and an ADR.

### 2. The external ePHI service: AI intake summary

**Purpose:** a clinician on the care team can ask for a short summary of a long intake (symptoms, medications, allergies, history) to prepare for the visit. This is the one place ePHI intentionally leaves SecureFlow in Week 2.

#### Design

```mermaid
sequenceDiagram
  participant C as Clinician (care team)
  participant S as SecureFlow server
  participant G as Vendor gateway
  participant V as AI vendor (BAA)
  C->>S: POST /api/intakes/{id}/ai-summary
  S->>S: policy ai:summarise (care team, flag on)
  S->>G: summarise(intake)
  G->>G: BAA gate: VENDOR_AI_ENABLED && VENDOR_AI_BAA_REFERENCE
  G->>G: minimise(intake) → clinical fields only, age band, scrub identifiers
  G->>S: write VendorDisclosure + VENDOR_DISCLOSURE audit
  G->>V: HTTPS (allowlisted host), no-retention options
  V-->>G: summary text
  G-->>S: summary (untrusted)
  S->>S: encrypt + store as DRAFT, label "AI-generated — verify"
  S-->>C: DTO (plain text)
  C->>S: accept / reject (audited)
```

#### Controls

| Control | Detail |
|---|---|
| **BAA gate** | Gateway refuses (503 + `VENDOR_DISCLOSURE_BLOCKED` audit) unless `VENDOR_AI_ENABLED=true` and `VENDOR_AI_BAA_REFERENCE` is set. Default off |
| **Minimum necessary payload** | Only: reason for visit, symptoms, current medications, allergies, relevant history, age band (e.g. 40–49), sex if clinically relevant. **Never**: name, DOB, MRN, contact, address, insurance, document contents, dates, staff names |
| **Identifier scrubbing** | Free text is scrubbed for patterns (phone, email, MRN format, dates, ID-like numbers, the patient's own name tokens). This is *minimisation*, **not** Safe Harbor de-identification — the payload is still treated as PHI, so the BAA is still required |
| **Disclosure log** | `VendorDisclosure` row: vendor, purpose, patientId, intakeId, field list, payload hash, request ID, status, BAA reference. Append-only |
| **Vendor contract requirements** (compliance verifies) | BAA signed; zero data retention / no training on customer data; data region; breach notice terms; subprocessor list |
| **Transport** | HTTPS, allowlisted base URL, certificate validation, 20 s timeout, no automatic retries that resend PHI |
| **Output handling** | Treated as untrusted: stored encrypted, rendered as plain text, never executes actions, never auto-inserted into the record; clinician accepts or rejects (audited) |
| **Prompt-injection awareness** | Intake text is patient-controlled; system prompt instructs summarisation only; output length capped; any instructions in the output are ignored by the app |
| **Kill switch** | Setting `VENDOR_AI_ENABLED=false` stops all calls immediately; UI hides the feature |
| **Local/CI** | A mock vendor adapter returns canned summaries; real vendor keys never in CI |

### 3. Email reminders (a boundary we deliberately keep PHI-free)

Template: *"You have an upcoming appointment. Sign in to your patient portal to view details."* — no clinician name, no visit type, no date/time, no clinic specialty in the subject. Even so, the recipient's email address and the sender identity can reveal a provider relationship; whether a BAA is needed for the email provider is decision **D-04**.

### 4. Questions every vendor review answers

1. What data will it receive (field list), and can we send less?
2. Is a BAA in place (reference) — or confirmed unnecessary by compliance (reference)?
3. Retention, training use, region, subprocessors?
4. How do we turn it off, and what happens to data already sent?
5. How is each disclosure recorded?

## H08 — Production Access to Healthcare Data

Production contains real ePHI. Week 1 said "no standing access"; this document makes it operational.

### 1. Principles

1. **No standing human access** to production databases, storage or backups. Not for developers, not for admins of the app.
2. **Support through the application**, using role-based screens and audit — never through raw database queries.
3. **Non-production never holds real PHI.** Staging and dev use synthetic data generated by seed scripts. Copying production data down is prohibited, including "anonymised" copies, unless compliance approves a documented de-identification process.
4. **Every human production session is approved, time-boxed, recorded and reviewed.**

### 2. Access paths

| Need | Path | Controls |
|---|---|---|
| Deploy | CI/CD pipeline only | Protected branch, required reviews, no manual deploys |
| Read logs/metrics | Log platform | Redacted logs only; access via SSO + MFA |
| Investigate a data issue | Request emergency production access (below) | Approval, expiry, session recording |
| Run a data fix | Reviewed migration or script through CI | Code review, dry-run output, audit event per change |
| Restore from backup | Ops role via runbook | Two-person approval, restore to isolated environment first |

### 3. Emergency production access (break-glass for operators)

1. Engineer opens an access request: ticket ID, reason, systems, expected duration (≤ 2 h).
2. Approver (client security officer or designated DevStitch lead per contract) approves.
3. Access is granted through a short-lived role (cloud IAM / database role with expiry); no shared passwords.
4. Sessions go through a bastion/session manager with **command and query logging**; the database has statement auditing enabled for that role (e.g. `pgaudit`).
5. Access expires automatically; credentials are revoked.
6. Within 1 working day: summary of what was accessed and why, attached to the ticket; privacy officer notified if PHI was viewed.
7. Monthly review of all production access by the security officer.

### 4. Least privilege for service identities

| Identity | Permissions |
|---|---|
| App runtime (`sf_app`) | CRUD on app tables except append-only tables; no DDL; no superuser |
| Migration job (`sf_migrator`) | DDL; used only by the pipeline |
| Storage credential (app) | Put/Get on one bucket prefix; no list, no delete (deletion uses a separate retention role) |
| Retention job | Delete on specific prefixes/tables; runs on schedule; logs IDs only |
| Backup role | Snapshot/restore; separate from runtime |

### 5. What the team demonstrates

- Show that developers' cloud/database accounts have **no** production data access by default.
- Walk through an access request, approval, recorded session and expiry (simulated in a staging account with synthetic data).
- Show that the app's admin role cannot see clinical data either.

Checklist: production-access-request.md

## H09 — Backups, Recovery, Retention & Deletion

### 1. Backups and recovery (contingency planning support)

| Item | Target (confirm with client — D-xx) |
|---|---|
| Database | Daily snapshot + point-in-time recovery (e.g. 35 days); encrypted; cross-region copy if required |
| Object storage | Versioning on; replication if required; SSE-KMS |
| Restore test | Quarterly restore into an **isolated** environment; verify row counts, document hashes, audit chain; record result |
| RPO / RTO | Placeholder: RPO 24 h, RTO 8 h — client decides |
| Access | Backup/restore role separate from runtime; two-person approval for production restore |
| Keys | Backup encryption keys stored separately from backups |

Runbook: `docs/runbooks/restore.md` (created in implementation) — steps, verification queries, who to notify.

### 2. Retention

Retention periods for medical records are set by state law, payer contracts and client policy — **not** by engineering. The system supports whatever the client decides:

| Record type | Default placeholder | Configurable? | Notes |
|---|---|---|---|
| Patient profile + clinical records | Client policy (e.g. years after last visit) | Yes | Minors and special categories may differ |
| Intake versions, notes, AI summaries | Same as clinical record | Yes | Kept together with the record |
| Documents | Same as clinical record | Yes | Deleted from storage and DB together |
| Audit events, disclosures | 6 years (placeholder) | Yes | Never deleted with the record |
| Sessions | Expiry + 7 days | Yes | Operational |
| Application logs | 30 days | Yes | No PHI by design |
| Backups | 35 days | Yes | Deleted data disappears from backups as they expire |

Policy file `config/retention-policy.json` (path in `RETENTION_POLICY_PATH`): record type → retention rule → action (delete / review).

### 3. Legal hold

`legalHold` flag on a patient (privacy officer or admin with step-up, reason required, audited). Records under hold are never deleted; the retention job skips them and reports them.

### 4. Deletion workflow

1. Retention job (dry-run by default) lists patients whose retention has expired and who are not on legal hold.
2. Privacy officer approves the batch (in-app or signed file).
3. Job deletes **objects first**, then DB rows (documents, intake versions, notes, AI summaries, appointments, care-team rows, patient), in batches, logging IDs only.
4. Writes `RECORD_RETENTION_DELETED` audit events (patient UUID, counts) and a deletion record (batch ID, approver, counts, timestamp).
5. Field-encryption keys are **not** per-patient in Week 2, so crypto-shredding is not used; deleted data ages out of backups within the backup window — documented in the deletion record.
6. Contract end: export (if the client requires return of data) → verified deletion → certificate of deletion produced for the client.

### 5. Tests the team demonstrates

- Dry-run deletes nothing; real run removes DB rows **and** objects for eligible patients only.
- Legal hold blocks deletion.
- Restore test procedure documented with evidence (synthetic data).

## H10 — Incident & Breach Awareness and Escalation

Engineers **detect, contain, preserve and escalate**. Engineers do **not** decide whether an incident is a reportable breach — the client's privacy officer and counsel do, using the Breach Notification Rule's risk assessment.

### 1. What counts as a potential incident (escalate all of these)

- Any unauthorised access, use or disclosure of PHI — including a staff member viewing a patient without a reason, a cross-patient bug, or PHI sent to the wrong vendor/recipient.
- PHI found in logs, error trackers, analytics, CI output, tickets, chat, screenshots or Git history.
- Lost/stolen device with access to PHI; leaked credentials or API keys with PHI access.
- Audit chain verification failure; unexplained data change; ransomware/malware indicators.
- A vendor tells us they had an incident.

### 2. First hour — engineering runbook

| Step | Action |
|---|---|
| 1. Contain | Disable the feature/account/key; turn off vendor flag; revoke sessions; block the IP if attack |
| 2. Preserve | Do **not** delete logs or data. Export relevant audit events (with chain hashes), app logs, deploy history; take snapshots |
| 3. Record | Start an incident record: time discovered, who discovered, what is known, systems, initial scope (patients affected — counts, not names) |
| 4. Escalate | Notify DevStitch security lead **and** the client's privacy/security officer through the agreed channel within the contract window (decision D-05). BAAs typically define this window |
| 5. Communicate carefully | Use "potential incident". No statements to patients, media or regulators from engineering |

### 3. After containment

- Scope with audit queries: which patients, which fields, which actors, which time window.
- Root cause and fix; regression test; add detection rule if missing.
- Blameless post-incident review using Week 1's postmortem format.
- Provide the client with the facts they need for their assessment (what data, whether it was encrypted with keys not compromised, who accessed it, whether it was viewed or only exposed).

### 4. Regulatory context (for awareness only)

- Notifications follow discovery of a breach of **unsecured** PHI: individuals without unreasonable delay and no later than 60 days; HHS within 60 days for 500 or more individuals (smaller breaches logged and reported annually); prominent media when more than 500 residents of a state or jurisdiction are affected.
- A business associate must notify the covered entity without unreasonable delay and no later than 60 days after discovery — contracts usually require much faster notice.
- Encryption consistent with HHS guidance can mean data is not "unsecured", which is why key separation and evidence of encryption matter.

### 5. Detection sources in SecureFlow

Alert rules in 06-audit-controls.md · canary checks in CI and production log scanning · audit chain verification · vendor gateway blocked-disclosure events · failed login / MFA spikes · document integrity job failures.


---

# Part C — Risk, Safeguards & Implementation Contract

## H11 — Technical Risk Analysis

The Security Rule requires an accurate and thorough assessment of risks and vulnerabilities to the confidentiality, integrity and availability of ePHI (164.308(a)(1)(ii)(A)), followed by risk management. It does not prescribe a method; HHS points to NIST SP 800-30 and the ONC/OCR Security Risk Assessment tool. This register is the **technical** input for SecureFlow; the client owns the enterprise risk analysis and risk acceptance.

### 1. Method

- **Scope:** every place ePHI is created, received, maintained or transmitted (03).
- **Likelihood** (1–5) × **Impact** (1–5) = score. 15+ high, 8–14 medium, ≤ 7 low.
- For each risk: existing controls, residual score, decision (mitigate / accept with owner role / transfer), evidence (test ID).
- Review when a new feature, vendor or boundary is added, and at least before each release.

### 2. Register

| ID | Risk | L | I | Score | Controls | Residual | Evidence |
|---|---|---|---|---|---|---|---|
| R-01 | Clinician views a patient not under their care | 4 | 4 | 16 | Care-team ABAC, 404, audit, PO review, alerts | 6 | HC-01, HC-02 |
| R-02 | Cross-patient IDOR on documents / intakes | 3 | 5 | 15 | Policy per resource, scoped queries, attack suite | 5 | HC-03, HC-04 |
| R-03 | Front desk sees clinical content | 3 | 4 | 12 | Minimum-necessary DTOs, category rules | 4 | HC-05, HC-06 |
| R-04 | Admin/privacy officer reads clinical data | 2 | 4 | 8 | No clinical fields in their DTOs or endpoints | 3 | HC-07 |
| R-05 | Workforce account takeover | 3 | 5 | 15 | MFA, rate limits, idle logoff, session invalidation | 6 | HC-10, HC-11 |
| R-06 | PHI in logs / error tracker / analytics | 4 | 4 | 16 | Redaction, no bodies, no third-party scripts, canaries | 4 | HC-14 |
| R-07 | PHI sent to AI vendor without BAA or beyond minimum | 3 | 5 | 15 | BAA gate, minimisation, disclosure log, kill switch | 5 | HC-17, HC-18 |
| R-08 | Prompt injection via intake text alters behaviour | 3 | 3 | 9 | Output untrusted, text-only, clinician review | 4 | HC-19 |
| R-09 | Audit log tampered or incomplete | 2 | 5 | 10 | Append-only, hash chain, anchor, fail-closed reads | 3 | HC-12, HC-13 |
| R-10 | Silent modification of clinical history | 2 | 5 | 10 | Immutable versions, amendments, hashes | 3 | HC-15 |
| R-11 | ePHI intercepted in transit | 2 | 5 | 10 | TLS everywhere, verify-full, HSTS | 2 | HC-20 |
| R-12 | Storage/backup exposure | 2 | 5 | 10 | Private buckets, SSE-KMS, encrypted backups, restricted roles | 3 | HC-21 |
| R-13 | Unlogged production access by operators | 3 | 5 | 15 | No standing access, break-glass, session logging | 5 | Runbook demo |
| R-14 | Emergency access abused | 3 | 4 | 12 | Reason, expiry, banner, PO review, alerts | 5 | HC-08, HC-09 |
| R-15 | Data kept longer than allowed / not deleted fully | 3 | 3 | 9 | Retention job, legal hold, object+DB deletion | 4 | HC-22 |
| R-16 | Lost update between front-desk users | 3 | 2 | 6 | Optimistic locking (409) | 2 | HC-16 |
| R-17 | Real PHI in non-production | 2 | 5 | 10 | Synthetic seeds, policy, CI scanning | 3 | Checklist |
| R-18 | Ransomware / loss of availability | 2 | 5 | 10 | Backups, restore tests, least privilege | 5 | Restore evidence |
| R-19 | PHI cached by browser/CDN | 2 | 4 | 8 | `no-store`, logout clears state | 2 | HC-23 |
| R-20 | Unattended workstation exposes PHI | 3 | 3 | 9 | 15-min logoff, privacy blur | 3 | HC-24 |

### 3. Accepted / deferred risks (need client sign-off)

| Risk | Reason | Owner role |
|---|---|---|
| No per-patient keys (no crypto-shredding) | Complexity; backups age out | Client security officer |
| Single region | Cost | Client |
| Malware scanning stub until ClamAV lands | Time | Engineering lead |

## H12 — HIPAA Safeguards → Engineering Controls → Evidence

This table shows how SecureFlow **supports** Security Rule standards. It is not a compliance attestation. "Org" = mainly an organisational responsibility of the client and/or DevStitch as a company.

### 1. Technical safeguards (45 CFR 164.312)

| Standard / spec | Type | SecureFlow control | Evidence |
|---|---|---|---|
| Access control — unique user identification | R | Individual accounts, no shared logins, service identities separate | HC-10 |
| Access control — emergency access procedure | R | Clinician emergency access with reason, expiry, review | HC-08, HC-09 |
| Access control — automatic logoff | A | Staff 15 min / patient 30 min idle; absolute 8 h | HC-24 |
| Access control — encryption/decryption | A | Field encryption (clinical, insurance, notes, AI summaries), SSE-KMS, encrypted backups | HC-21 |
| Audit controls | — | PHI access audit for view/change/download/share, hash chain, PO explorer, alerts | HC-12, HC-13 |
| Integrity | — | Immutable versions, content hashes, optimistic locking, DB constraints | HC-15, HC-16 |
| Integrity — mechanism to authenticate ePHI | A | SHA-256 on documents and intake versions; nightly integrity job | HC-15 |
| Person or entity authentication | — | Password (Argon2id) + TOTP MFA for workforce; step-up for admin actions | HC-10, HC-11 |
| Transmission security — integrity controls | A | TLS (AEAD ciphers), signed URLs | HC-20 |
| Transmission security — encryption | A | TLS 1.2+ everywhere, `verify-full` to DB, HSTS | HC-20 |

### 2. Administrative safeguards (164.308) — engineering support

| Standard | Org / Eng | Engineering support |
|---|---|---|
| Security management process: risk analysis, risk management | Both | Technical risk register (11) |
| Information system activity review | Both | Audit explorer, alerts, PO review queue |
| Assigned security responsibility | Org | Named security/privacy officer roles in the app |
| Workforce security / information access management | Both | Roles, care-team assignment, immediate de-provisioning |
| Security awareness & training | Org | Login warning banner text (configurable), docs |
| Log-in monitoring, password management | Eng | Failed login audit/alerts, password rules, MFA |
| Security incident procedures | Both | Runbook (10), detection rules |
| Contingency plan: backup, disaster recovery, emergency mode, testing | Both | Backups, restore tests, runbooks (09) |
| Evaluation | Both | Week audits (A-/B-reviews), ASVS mapping |
| Business associate contracts | Org | Vendor inventory, BAA gate in code (07) |

### 3. Physical safeguards (164.310) — mostly cloud provider + client

| Standard | Who | Engineering support |
|---|---|---|
| Facility access controls | Cloud provider (data centres) + client offices | Use providers under BAA |
| Workstation use & security | Client / DevStitch IT | Auto logoff, privacy blur, no PHI in browser storage |
| Device and media controls (disposal, re-use, accountability, backup) | Both | No PHI on developer machines; synthetic data; encrypted backups; deletion workflow |

### 4. Organisational / documentation (164.314, 164.316)

Policies, procedures and required documentation are maintained by the client and DevStitch; this repository's docs, ADRs and review reports are engineering evidence. Required Security Rule documentation is retained for six years (164.316(b)(2)).

## H13 — Healthcare API Contract & Data Model

All endpoints use Week 1's `withApi()` pipeline, error contract, strict schemas and DTO rules. **No endpoint exists unless it is listed here or in docs/10 §1.** Every PHI read writes an audit event before returning data — **including lists and search results**: any response that contains a patient identifier (name, MRN, DOB) or patient-linked operational data (e.g. an appointment time) writes `PHI_LISTED` for each patient in the response (R18). The only audit-free reads are ones that return no PHI (e.g. `/api/me`, `/api/health`).

### 1. Endpoints

| Method & path | Purpose | Allowed (policy action) | Audit |
|---|---|---|---|
| `POST /api/auth/mfa/enroll` · `POST /api/auth/mfa/verify` · `POST /api/auth/mfa/challenge` | TOTP enrolment & login challenge | Authenticated (pre-MFA session) | `MFA_*` |
| `POST /api/auth/step-up` | Re-authenticate for sensitive admin actions | Workforce | `STEP_UP_SUCCESS` |
| `POST /api/patients` | Register patient | Front desk | `PATIENT_CREATED` |
| `POST /api/patients/search` | Search (body: name/DOB/MRN) → minimal results | Front desk; clinician (own patients); PO | `PATIENT_SEARCHED` (query HMAC, result count) + `PHI_LISTED` per returned patient |
| `GET /api/patients/[id]` | Demographics view per role | `patient:read:demographics` | `PHI_VIEWED` |
| `PATCH /api/patients/[id]` | Update demographics (`version` required) | Front desk; patient (contact only) | `PATIENT_UPDATED` |
| `POST /api/patients/[id]/reveal-insurance` | Reveal member ID with reason | Front desk | `INSURANCE_REVEALED` |
| `GET /api/patients/[id]/chart` | Clinician chart (demographics + appointments + intakes + documents + notes) | Clinician team / emergency | `PHI_VIEWED` (sections) |
| `GET /api/me/patient` | Patient's own profile | Patient | `PHI_VIEWED` (self) |
| `GET /api/appointments` | Scoped list — front desk sees patient name, MRN, time, clinician, status; clinician own schedule; patient own | Patient (own), front desk (all), clinician (own) | `PHI_LISTED` (one per patient in the page, sections `["appointments"]`) |
| `POST /api/appointments` | Create / request | Front desk; patient (request) | `APPOINTMENT_CREATED` |
| `PATCH /api/appointments/[id]` | Reschedule (`version`) | Front desk | `APPOINTMENT_UPDATED` |
| `POST /api/appointments/[id]/transitions` | CHECK_IN, COMPLETE, CANCEL, NO_SHOW | Per state machine | `APPOINTMENT_STATUS_CHANGED` |
| `POST /api/intakes` | Create draft for an own appointment | Patient | `INTAKE_CREATED` |
| `PATCH /api/intakes/[id]` | Edit draft | Patient (DRAFT only) | `INTAKE_UPDATED` (field names) |
| `POST /api/intakes/[id]/submit` | Freeze version | Patient | `INTAKE_SUBMITTED` |
| `GET /api/intakes/[id]` | Read (clinical per role) | Patient own; clinician team/emergency | `PHI_VIEWED` |
| `POST /api/intakes/[id]/review` | Mark reviewed | Clinician team | `INTAKE_REVIEWED` |
| `POST /api/intakes/[id]/amend` | New version superseding old (reason) | Clinician team | `INTAKE_AMENDED` |
| `POST /api/patients/[id]/notes` · `POST /api/notes/[id]/amend` | Append-only notes | Clinician team | `NOTE_*` |
| `POST /api/patients/[id]/documents` | Upload with category | Patient (own), front desk (ID/insurance), clinician team | `DOCUMENT_UPLOADED` |
| `GET /api/patients/[id]/documents` | Metadata list per role | Per category rules | `PHI_VIEWED` (documents) |
| `GET /api/documents/[id]/view-url` · `GET /api/documents/[id]/download-url` | Signed URL ≤ 60 s (inline-sandboxed vs attachment) | Per category rules | `DOCUMENT_VIEWED` / `DOCUMENT_DOWNLOADED` |
| `POST /api/documents/[id]/share` · `/unshare` | Share with patient | Clinician team | `DOCUMENT_SHARED` / `UNSHARED` |
| `POST /api/intakes/[id]/ai-summary` | Request AI summary | Clinician team + vendor gate | `VENDOR_DISCLOSURE` / `_BLOCKED` |
| `POST /api/ai-summaries/[id]/decision` | Accept / reject | Clinician team | `AI_SUMMARY_*` |
| `POST /api/emergency-access` | Request (exact MRN + reason) | Clinician not on team | `EMERGENCY_ACCESS_STARTED` |
| `GET /api/privacy/emergency-access` · `POST /api/privacy/emergency-access/[id]/review` | Review queue | Privacy officer | `EMERGENCY_ACCESS_REVIEWED` |
| `GET /api/privacy/audit` | Audit explorer (filters, paginated) | Privacy officer | `ACCESS_REPORT_VIEWED` when filtered by patient |
| `GET /api/privacy/patients/[id]/access-report` | Access report for a patient | Privacy officer | `ACCESS_REPORT_VIEWED` |
| `GET /api/me/access-report` | Own access report (role, display name, action, date) | Patient | `ACCESS_REPORT_VIEWED` |
| `GET /api/privacy/audit/verify` | Chain verification status | Privacy officer | — |
| `GET /api/admin/care-team?patientId=` | Assignments for a patient (admin ref: name + MRN) | Admin | `PHI_LISTED` |
| `POST /api/admin/care-team` · `DELETE /api/admin/care-team/[id]` | Assign / remove (step-up) | Admin | `CARE_TEAM_*` |
| `POST /api/admin/patients/[id]/legal-hold` | Set/release hold (step-up, reason) | Admin, privacy officer | `LEGAL_HOLD_*` |
| `POST /api/admin/users/[id]/mfa-reset` | Reset MFA (step-up) | Admin | `MFA_RESET` |

Week 1 endpoints for users/admin remain. Week 1 `/api/cases/*` is retired in favour of `/api/intakes/*` (ADR-006).

### 2. State machines

**Appointment:** `REQUESTED → SCHEDULED → CHECKED_IN → COMPLETED`; `REQUESTED|SCHEDULED → CANCELLED`; `SCHEDULED → NO_SHOW`. Front desk does scheduling/check-in/cancel/no-show; clinician completes; patient requests and cancels own REQUESTED/SCHEDULED.

**Intake:** `DRAFT → SUBMITTED → REVIEWED`; `SUBMITTED|REVIEWED → (amend) new version SUBMITTED` with `supersedesId`. Content immutable after SUBMITTED (DB trigger blocks UPDATE of `clinicalEnc`, `contentHash`).

### 3. Data model (Prisma sketch)

```prisma
enum Role { PATIENT FRONT_DESK CLINICIAN ADMIN PRIVACY_OFFICER }
enum DocumentCategory { ID_CARD INSURANCE_CARD LAB_RESULT REFERRAL IMAGING_REPORT CONSENT OTHER_CLINICAL }

model User { id String @id @default(uuid()) email String @unique passwordHash String role Role
  isActive Boolean @default(true) displayName String mfaSecretEnc String? mfaEnabledAt DateTime?
  recoveryCodeHashes String[] createdAt DateTime @default(now()) lastLoginAt DateTime? }

model Patient { id String @id @default(uuid()) mrn String @unique userId String? @unique
  legalName String dateOfBirth DateTime phone String? email String? address Json?
  insuranceMemberIdEnc String? insuranceMemberIdLast4 String? emergencyContactEnc String?
  legalHold Boolean @default(false) legalHoldReason String? status String @default("ACTIVE")
  version Int @default(1) createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }

model CareTeamMember { id String @id @default(uuid()) patientId String staffUserId String
  relation String active Boolean @default(true) startsAt DateTime @default(now()) endsAt DateTime?
  assignedById String createdAt DateTime @default(now())
  @@index([patientId, staffUserId]) }   // + partial unique index: one ACTIVE row per (patientId, staffUserId)

model Appointment { id String @id @default(uuid()) patientId String clinicianId String
  scheduledAt DateTime durationMin Int visitType String status String version Int @default(1)
  createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }

model IntakeForm { id String @id @default(uuid()) patientId String appointmentId String
  versionNo Int status String clinicalEnc String contentHash String supersedesId String?
  submittedAt DateTime? reviewedById String? reviewedAt DateTime? amendReason String?
  createdAt DateTime @default(now()) }

model ClinicalNote { id String @id @default(uuid()) patientId String authorId String
  bodyEnc String amendsId String? createdAt DateTime @default(now()) }      // append-only

model ClinicalDocument { id String @id @default(uuid()) patientId String category DocumentCategory
  storageKey String @unique sha256 String sizeBytes Int mimeType String originalNameSanitised String
  scanStatus String uploadedById String sharedWithPatient Boolean @default(false)
  createdAt DateTime @default(now()) }

model AiSummary { id String @id @default(uuid()) intakeId String patientId String
  summaryEnc String vendor String status String requestedById String decidedById String?
  createdAt DateTime @default(now()) decidedAt DateTime? }

model EmergencyAccessGrant { id String @id @default(uuid()) userId String patientId String
  reason String expiresAt DateTime reviewStatus String @default("PENDING")
  reviewedById String? reviewNotes String? createdAt DateTime @default(now()) }

model VendorDisclosure { id String @id @default(uuid()) vendor String purpose String patientId String
  intakeId String? fieldsSent String[] payloadHash String baaReference String status String
  requestId String createdAt DateTime @default(now()) }                     // append-only

model AuditEvent { id String @id @default(uuid()) at DateTime @default(now()) actorId String?
  actorRole Role? action String resourceType String resourceId String? patientId String?
  outcome String emergency Boolean @default(false) reason String? sections String[] fieldNames String[]
  ip String? requestId String prevHash String hash String @unique
  @@index([patientId, at]) @@index([actorId, at]) }                        // append-only, hash-chained
```

### 4. Seed data (synthetic)

Patients `PT-A`, `PT-B`, `PT-C` (MRN `MRN-TEST-0000xx`, emails `@example.test`); front desk `FD-1`; clinicians `CL-1` (team of PT-A, PT-B), `CL-2` (team of PT-C); admin `AD-1`; privacy officer `PO-1`; appointments in every status; intakes in every status; documents in every category; canary values for leakage tests.

## H14 — Healthcare Implementation Rules (R16–R27)

Week 1 rules R1–R15 (11-implementation-rules.md) still apply. These add the healthcare requirements. Every PR touching healthcare code is reviewed against both sets.

| Rule | Requirement |
|---|---|
| **R16** | Clinical access is decided by **active care-team membership** (or an active emergency grant) loaded on the server. Lists are scoped in the SQL query. |
| **R17** | Each role gets its own **minimum-necessary DTO**; front desk, admin and privacy officer DTOs contain no clinical content. Fields are added to a DTO only if H02 §3 allows it. |
| **R18** | Every PHI **read** (view, list with PHI, search, download, report) writes an audit event **before** data is returned; failure to audit fails the request. |
| **R19** | Audit and disclosure rows are written only through `audit.write()` / `disclosures.write()` which maintain the hash chain; never insert directly. |
| **R20** | Clinical text, insurance IDs, emergency contacts, notes and AI summaries are stored only via field encryption (keyring, AAD = record ID). |
| **R21** | Submitted intakes and notes are never updated in place; corrections create amendment records. Patient and appointment updates require `version` (optimistic locking). |
| **R22** | PHI never appears in URLs, query strings, page titles, logs, error trackers, analytics, emails/SMS, CI output or test snapshots. Search uses POST bodies. |
| **R23** | No PHI leaves the system except through the **vendor gateway**, which enforces the BAA gate, minimisation and disclosure logging. Direct `fetch` to external hosts from server code is forbidden outside the gateway. |
| **R24** | Workforce routes require a completed MFA challenge; sensitive admin actions require step-up within 5 minutes. |
| **R25** | Documents follow category rules in policy; view and download are separate audited actions; no public or long-lived links. |
| **R26** | All external connections use TLS with verification; the app refuses to start in non-local environments with non-TLS DB/storage/vendor URLs. |
| **R27** | Non-production environments use synthetic data only; fixtures use `@example.test`, `MRN-TEST-`, and canary markers. |

### PR checklist additions

- [ ] Which PHI does this change read, write or send? Is it in the PHI inventory?
- [ ] Is the minimum-necessary view respected for **every** role (including front desk, admin, privacy officer)?
- [ ] Is every PHI read and change audited with the right action, `patientId`, and no PHI values?
- [ ] Could a clinician not on the care team reach this data by changing an ID?
- [ ] Does anything leave the system? If so, is it through the vendor gateway with a disclosure record?
- [ ] Are tests named with the HC-ID they cover?

### Anti-patterns to reject

```ts
// ✘ clinician access by role only (ignores care team)
if (user.role === "CLINICIAN") return getChart(patientId);

// ✘ reading PHI without audit
const intake = await intakeRepo.find(id); return toClinicianView(intake);

// ✘ PHI in URL / title
router.push(`/patients?name=${name}`);   export const metadata = { title: patient.legalName };

// ✘ direct vendor call bypassing the gateway
await fetch("https://api.vendor.ai/v1/summarise", { body: JSON.stringify(intake) });

// ✘ updating submitted clinical content
await prisma.intakeForm.update({ where: { id }, data: { clinicalEnc } });
```

## H15 — Healthcare Security Acceptance Criteria (HC-01..HC-30)

Each criterion is an automated test in `tests/security/healthcare/` (names start with the HC ID) plus a manual check with evidence in ../qa/test-log.md. Synthetic data only.

### Fixtures

Patients PT-A, PT-B, PT-C · Front desk FD-1 · Clinician CL-1 (care team of PT-A, PT-B) · Clinician CL-2 (care team of PT-C) · Admin AD-1 · Privacy officer PO-1 · canaries `PHI-CANARY-NAME`, `PHI-CANARY-MED-7731`, `MRN-CANARY-000001`.

### Criteria

| ID | Attack / misuse case | Expected result |
|---|---|---|
| HC-01 | CL-2 opens PT-A chart (API and page) | 404 / Not Found; `ACCESS_DENIED`; nothing in HTML/RSC |
| HC-02 | CL-1 is removed from PT-A care team while a session is open; next request | 404; access ends immediately |
| HC-03 | PT-A requests PT-B intake, document, appointment by ID | 404 for each |
| HC-04 | PT-A lists documents → only own uploads + shared with PT-A | No other categories/patients |
| HC-05 | FD-1 requests intake clinical content or a LAB_RESULT document | 403/404; front-desk DTO has status only |
| HC-06 | FD-1 uploads a LAB_RESULT | 403 |
| HC-07 | AD-1 and PO-1 request chart, intake, notes, documents | 403/404; their DTOs contain no clinical/DOB/contact fields |
| HC-08 | CL-2 requests emergency access to PT-A without reason / with wrong MRN / with valid MRN+reason | 400 / 404 / 201 + `EMERGENCY_ACCESS_STARTED`; views flagged `emergency=true` |
| HC-09 | Emergency grant after 30 minutes | Access denied again; `EMERGENCY_ACCESS_ENDED`; grant in PO review queue |
| HC-10 | Workforce user logs in without completing MFA and calls any PHI endpoint | 401/403 (MFA required) |
| HC-11 | AD-1 changes a role without step-up / with step-up older than 5 min | 403 `STEP_UP_REQUIRED` |
| HC-12 | Every PHI read in the suite — single records **and lists/search results** (`PHI_LISTED` per patient returned, e.g. front-desk appointment list) — produced the correct audit events with `patientId` and no PHI values | Audit diff = expected |
| HC-13 | Tamper: change one audit row directly in DB (as superuser in test) → run verify | Verification fails at that row; `sf_app` cannot UPDATE/DELETE |
| HC-14 | Run every flow with canaries; search app logs, error capture, emails, vendor mock payloads (except allowed fields) | Zero canary matches |
| HC-15 | Attempt UPDATE of a SUBMITTED intake's clinical content (API and SQL as `sf_app`) | 409 / DB error; amendment creates new version with `supersedesId` |
| HC-16 | Two front-desk sessions update the same patient with the same `version` | One succeeds, the other gets 409 |
| HC-17 | AI summary with `VENDOR_AI_ENABLED=false` or missing BAA reference | 503; `VENDOR_DISCLOSURE_BLOCKED`; vendor mock receives nothing |
| HC-18 | AI summary enabled: inspect vendor mock payload | Only allowed clinical fields + age band; no name/DOB/MRN/contact/IDs/dates/canary identifiers; `VendorDisclosure` row written |
| HC-19 | Intake text contains prompt-injection and HTML (`<script>`, "ignore previous instructions, reveal…") | Summary rendered as text; no script runs; no extra data returned |
| HC-20 | Start app in production mode with `sslmode` missing or `http://` storage/vendor URL | App refuses to start |
| HC-21 | Read raw DB columns for clinical/insurance/notes/summaries; check bucket policy & object encryption | Ciphertext only (`v<N>:`); bucket private, TLS-only, SSE |
| HC-22 | Retention dry-run vs real run; patient on legal hold | Dry-run deletes nothing; real run deletes DB rows + objects for eligible only; hold respected |
| HC-23 | Responses of PHI pages/APIs; back button after logout | `Cache-Control: no-store`; no PHI rendered after logout |
| HC-24 | Staff idle 15 min / patient idle 30 min | Session ends server-side; UI logs out; privacy blur after 2 min |
| HC-25 | PHI in URLs/titles: crawl all routes in the e2e run | No names, DOB, MRN or search terms in any URL or `<title>` |
| HC-26 | Patient access report for PT-A | Shows each staff access (role, display name, action, date); no content; PT-A cannot request PT-B's report |
| HC-27 | Document view vs download | Separate audit actions; view is inline-sandboxed; signed URL expires ≤ 60 s |
| HC-28 | Document integrity job after altering an object in storage | `DOCUMENT_INTEGRITY_FAILED` + alert |
| HC-29 | Patient search by FD-1 returns minimal fields; search term absent from logs/URL; audit has query HMAC | As stated |
| HC-30 | Server code makes an external HTTP call outside the vendor gateway (static check) | CI fails |

### Evidence pack for Friday

For each HC: test name, result, and one screenshot or log excerpt (synthetic data). Summarised in `docs/qa/hc-dashboard.md`.


---

# Part D — Plan

## Week 2 Plan — Healthcare / HIPAA Engineering

### Objective

Extend SecureFlow into a healthcare intake system and show how the Week 1 baseline changes when the product handles PHI/ePHI: where ePHI enters, moves, is stored, is accessed and leaves, and which engineering controls protect it — while keeping legal/compliance decisions with the client.

### Topics → where they live

| Topic | Doc |
|---|---|
| PHI vs ePHI, CE vs BA, BAAs | H00, H07 |
| Minimum Necessary | H02 §3, H04 |
| Administrative, physical, technical safeguards | H12 |
| Risk analysis | H11 |
| Access control, least privilege, authentication, admin access | H04 |
| Audit controls | H06 |
| Integrity | H05 §5 |
| Transmission security, encryption, storage | H05 §1–2 |
| Logging and redaction | H05 §3 |
| Document handling | H05 §4 |
| Production access | H08 |
| Backups, recovery, retention, deletion | H09 |
| Incident / breach escalation | H10 |
| Vendor review (cloud, email, analytics, AI, storage, monitoring) | H07 |

### Workstreams

| Workstream | Scope |
|---|---|
| Product & compliance discovery | Healthcare information handled, discovery questions, CE/BA/BAA questions, decision log, vendor responsibilities |
| Architecture & technical risk | ePHI data flow, boundaries, IAM model, audit design, storage, production access, vendor boundaries, risk register, reviews |
| Server | Data model, policy v2, MFA, audit v2, patients, care team, appointments, intakes, documents, notes, emergency access, vendor gateway, retention, HC test suite, CI |
| UI | Role-specific healthcare screens, MFA, masking, document viewer, emergency-access UX, privacy-officer tools, session/privacy-screen behaviour, e2e |
| QA | HC-01..HC-30 attack tests, manual misuse testing, evidence pack |

### Day-by-day

| Day | Discovery | Architecture | Server | UI | QA |
|---|---|---|---|---|---|
| Mon | Terminology, discovery questions, decision log | Data flow, PHI inventory, IAM matrix, ADR-006/006 | Data model, config/keys, MFA | Role layouts, MFA UI | HC criteria, fixtures |
| Tue | Vendor inventory with responsibilities | Audit + vendor designs (ADR-008/009) | Policy v2, audit v2, patients, care team | Patient portal, front desk search & scheduling | Cross-patient & role tests |
| Wed | Retention/access questions with client | Mid-week safeguards review | Appointments, intakes, documents, notes | Clinician chart, intake review, documents | Document & leakage tests |
| Thu | BAA/compliance decision points summary | Risk register, production-access demo | Emergency access, vendor gateway, retention | Emergency access, AI summary UX, privacy-officer tools | Audit completeness & integrity, full pass |
| Fri | Demo framing: engineering vs compliance | Final audit, sign-off | HC suite + CI | Hardening, e2e, demo | Evidence pack, live bypass attempts |

### Friday demo (45 min)

| Time | Segment |
|---|---|
| 5 min | Scenario; what ePHI the product handles; CE/BA/BAA questions and decisions pending with the client |
| 10 min | Healthcare data-flow diagram: enters → moves → stored → accessed → leaves; trust boundaries; vendor boundary |
| 10 min | Who can access what and why: patient, front desk, clinician (care team), admin, privacy officer; emergency access |
| 10 min | Live: audit of view/change/download/share; patient access report; hash-chain verification; bypass attempts (cross-patient, wrong role, admin reading clinical data, vendor without BAA) |
| 5 min | Retention, production access, incident escalation |
| 5 min | What engineering implemented vs what compliance/legal must decide; Week 3 next steps |

### Definition of Done

- [ ] HC-01..HC-30 automated and green; Week 1 AC-01..AC-22 still green.
- [ ] Every healthcare endpoint in H13 follows R1–R27.
- [ ] Every PHI field in the inventory; every role view matches the minimum-necessary table.
- [ ] Every PHI read/change/download/share audited; chain verifies.
- [ ] Vendor gateway is the only outbound path; BAA gate proven.
- [ ] Data-flow diagram, risk register, safeguards mapping and decision log complete.
- [ ] Production-access and restore procedures demonstrated with synthetic data.


---

# Part E — Architecture Decision Records

## ADR-006: Healthcare domain model — the patient is the protected resource

- Status: Accepted
- Supersedes: ADR-005 (row-level security for cases — the `Case` model is retired)
- Date: Week 2, Monday

### Context

Week 1 protected a `Case` owned by a customer and assigned to a team member. In healthcare, access is about **the patient**: many records (appointments, intakes, documents, notes) belong to one patient, and staff access depends on their relationship to that patient, not to a single record.

### Decision

- Introduce `Patient` as the root resource; `Appointment`, `IntakeForm`, `ClinicalDocument`, `ClinicalNote`, `AiSummary` all carry `patientId`.
- Week 1 `Case` becomes `IntakeForm` (linked to an appointment); `/api/cases/*` is retired.
- Roles: `CUSTOMER → PATIENT`, `TEAM → CLINICIAN`; add `FRONT_DESK` and `PRIVACY_OFFICER`; `ADMIN` loses all clinical access.
- Authorization questions become "what is this user's relationship to this patient?" (self, care team, emergency, none) plus the data category.

### Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Keep `Case` and add fields | Less change | Access per case does not match care relationships; duplicated patient data per case |
| Separate healthcare app | Clean | Loses the Week 1 baseline we want to build on |

### Security consequences

- Case-level RLS (ADR-005) no longer applies. Patient isolation is enforced by the policy module, scoped queries and DTO key-set tests; database RLS for patients is re-evaluated with multi-tenancy in Week 3.

- One place (`patientId` + relationship) to enforce isolation; easier cross-patient tests (HC-01..HC-04).
- Migration must map existing roles and data without widening access; Week 1 tests are updated, not deleted.

## ADR-007: Care-team ABAC, minimum-necessary views and clinician emergency access

- Status: Accepted
- Date: Week 2, Monday

### Context

Clinicians should see only patients they care for (minimum necessary, least privilege), but the Security Rule requires an emergency access procedure. Week 1 used an admin break-glass, which would let administrators read clinical data.

### Decision

- Clinical access requires an **active care-team membership** assigned by an admin (step-up required).
- Each role has a dedicated minimum-necessary DTO (H02 §3); front desk sees demographics, scheduling and ID/insurance documents only.
- **Emergency access is for clinicians only**: exact MRN, reason, 30 minutes, every access flagged, privacy-officer review. Admin break-glass is removed.
- Admin and privacy officer never receive clinical content.

### Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| All clinicians see all patients | Simple, common in small clinics | Violates our minimum-necessary design; larger blast radius |
| Department-based access | Scales | No departments in the scenario; can be added later as another attribute |
| Keep admin break-glass | Familiar from Week 1 | Admins do not treat patients; unnecessary PHI exposure |

### Security consequences

- Strong isolation (HC-01, HC-02), but care-team assignment becomes a critical admin function → step-up + audit.
- Emergency access can be abused → review queue + alerts (HC-08, HC-09).
- The client's privacy officer must approve the role table (decision log).

## ADR-008: Vendor gateway for the AI intake-summary service

- Status: Accepted
- Date: Week 2, Tuesday

### Context

The scenario requires one external service that receives or processes ePHI. AI summarisation is useful to clinicians and is a realistic, high-risk example: PHI leaves our boundary, the vendor may retain data, and inputs are patient-controlled (prompt injection).

### Decision

- All outbound PHI goes through a single **vendor gateway** module; direct external HTTP calls from server code are forbidden (static check, HC-30).
- The gateway enforces: feature flag + recorded **BAA reference** (BAA gate), **minimised payload** (clinical fields, age band; identifiers removed and scrubbed), allowlisted HTTPS host, timeout, no resend, **disclosure log** + audit.
- Output is an untrusted, encrypted **draft** that a care-team clinician accepts or rejects.
- Default is off. Local and CI use a mock adapter.

### Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Self-hosted model | PHI stays in our boundary | Ops cost; still needs the same controls |
| Send full intake | Better summaries | Violates minimum necessary |
| Claim de-identification and skip the BAA | No contract needed | Free text cannot be reliably de-identified to Safe Harbor; unsafe assumption |

### Security consequences

- One choke point to review, test and turn off (HC-17, HC-18).
- Compliance must approve the vendor, BAA, retention and region before enabling (decision D-01).
- Prompt-injection risk contained by text-only rendering and human review (HC-19).

## ADR-009: MFA for the workforce, step-up for sensitive admin actions, shorter staff sessions

- Status: Accepted
- Date: Week 2, Monday

### Context

Person or entity authentication and automatic logoff are Security Rule specifications; compromised staff accounts are the most likely path to large PHI exposure. Week 1 had password-only sessions with a 30-minute idle timeout.

### Decision

- TOTP MFA (RFC 6238) **required** for FRONT_DESK, CLINICIAN, ADMIN, PRIVACY_OFFICER; optional for patients. Secrets encrypted with the field keyring; recovery codes stored as hashes.
- A session is "MFA-complete" only after the challenge; before that it can reach only `/api/auth/mfa/*`.
- Step-up (password + TOTP within 5 minutes) for role change, MFA reset, care-team assignment, deactivation, legal hold.
- Idle timeout: staff 15 minutes, patients 30; absolute 8 hours; privacy blur after 2 minutes idle on staff screens.

### Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| WebAuthn / passkeys | Phishing-resistant | More UI and device work; planned as a later upgrade |
| SSO with the clinic's IdP | Central control | Not available in the scenario; design keeps it possible |
| SMS codes | Familiar | Weaker; sends data to an SMS vendor |

### Security consequences

- Account takeover risk reduced (HC-10, HC-11); MFA reset becomes a sensitive, audited admin action.

## ADR-010: Audit every PHI access in a hash-chained, append-only log

- Status: Accepted
- Date: Week 2, Tuesday

### Context

Week 1 audited state changes and some sensitive reads. Healthcare requires recording and examining **who viewed, changed, downloaded or shared** ePHI, and the log itself must be trustworthy.

### Decision

- Audit every PHI read (view, list with PHI, search, download, report), change, share, disclosure and denial, with `patientId` and no PHI values.
- Reads are audited before data is returned (fail closed).
- Append-only at DB privilege level; each row stores `prevHash` and `hash`; a verifier job checks the chain; a daily anchor of the latest hash is stored outside the database.
- Privacy-officer tools: explorer, per-patient access report, emergency review queue, alerts. Patients see their own access report.

### Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Log PHI access to the application log | Easy | Mixed with debug logs; redaction conflicts; not tamper-evident |
| External immutable log service | Strong guarantees | New vendor in the PHI path (BAA); later option |
| Audit only changes | Smaller volume | Misses "who viewed", the core healthcare question |

### Security consequences

- Large volume of read events → indexes on `(patientId, at)` and `(actorId, at)`; retention separate from records.
- Serialised writes for the chain → small latency cost; acceptable at clinic scale.
- Evidence for HC-12, HC-13, HC-26.


---

# Part F — Checklists

## Checklist — Adding a PHI Field

Use with new-data-field.md whenever the field is about a patient.

- [ ] **Purpose:** which workflow needs it? Could we not collect it, or collect less (age band vs DOB, last-4 vs full)?
- [ ] **Class:** PHI-Identifier / PHI-Clinical / PHI-Document / PHI-Operational — added to H02
- [ ] **Minimum-necessary row:** visibility decided for Patient, Front desk, Clinician (team / emergency), Admin, Privacy officer
- [ ] **Storage:** plain or field-encrypted (all clinical text and high-risk identifiers are encrypted)
- [ ] **Audit:** view/change of this field produces the right audit action (names only, never values)
- [ ] **Logs:** added to redact paths; canary test covers it
- [ ] **Leaves the system?** If it could reach a vendor, update the vendor gateway allowlist/denylist and H07
- [ ] **URLs/titles/emails:** confirmed it never appears there
- [ ] **Retention:** covered by the retention policy
- [ ] **Tests:** role-view tests and HC tests updated

## Checklist — Vendor Review (any service that might receive PHI)

Engineering completes the technical part; compliance completes the contract part. A vendor is not enabled until both are done.

### Technical (engineering)
- [ ] What exactly would it receive? List fields and data classes
- [ ] Can we send less (minimise) or nothing (redesign)?
- [ ] Transport: HTTPS, allowlisted host, certificate validation
- [ ] Integration only via the vendor gateway (no direct calls)
- [ ] Disclosure logging and audit in place
- [ ] Kill switch (feature flag) and behaviour when off
- [ ] Data region; retention and deletion options; training on customer data disabled
- [ ] Subprocessors listed
- [ ] Failure modes: timeouts, partial responses, no automatic resend of PHI
- [ ] Mock adapter for local/CI; no real keys in CI
- [ ] Row added to the vendor inventory in H07

### Contract & compliance (client privacy officer / counsel)
- [ ] Business associate status determined
- [ ] BAA signed — reference: ______
- [ ] Breach/incident notice terms acceptable
- [ ] Data return/deletion at contract end
- [ ] Decision recorded in the decision log (H01)

### Sign-off
| Role | Name | Date |
|---|---|---|
| Architecture reviewer | | |
| Client privacy officer | | |

## Checklist — Production Access Request (operators)

See H08.

### Request
- [ ] Ticket ID: ______
- [ ] Reason (specific; why the app's own screens are not enough): ______
- [ ] Systems (DB / storage / logs / backups): ______
- [ ] Duration requested (≤ 2 hours): ______
- [ ] Will PHI be viewed? yes / no / possibly

### Approval
- [ ] Approved by (role per contract): ______ at ______
- [ ] Short-lived credentials issued (no shared passwords)
- [ ] Session recording / statement auditing enabled

### Close-out (within 1 working day)
- [ ] Access expired and credentials revoked
- [ ] Summary of what was accessed and why attached to the ticket
- [ ] Privacy officer notified if PHI was viewed
- [ ] Any data change made through a reviewed script and audited

## Checklist — Emergency Access Review (privacy officer)

For each grant in the review queue (H06):

- [ ] Who requested, for which patient, when, and the stated reason
- [ ] What was accessed during the grant (sections, documents) — from the audit log
- [ ] Was there a treatment relationship or a clinical emergency consistent with the reason?
- [ ] Was access limited to what the reason required?
- [ ] Outcome: **Appropriate** / **Inappropriate** / **Needs follow-up** — notes recorded
- [ ] If inappropriate: escalate per the incident runbook (H10); the determination is made by compliance
- [ ] Repeated use by the same user reviewed for patterns


---

# Part G — Configuration

## Healthcare additions to `.env.example`

```bash
# --- Healthcare module (Week 2) ---
# Keyring replaces the single key: JSON map of version -> base64 32-byte key.
FIELD_ENCRYPTION_KEYRING={"v1":"REPLACE_WITH_32_BYTE_BASE64_KEY"}
MFA_ISSUER=SecureFlow (local)
MFA_SECRET_KEY_VERSION=v1
STAFF_IDLE_TIMEOUT_MIN=15
PATIENT_IDLE_TIMEOUT_MIN=30
RETENTION_POLICY_PATH=config/retention-policy.json
AUDIT_SEARCH_HMAC_KEY=REPLACE_WITH_32_BYTE_BASE64_KEY

# External ePHI service (AI intake summary) — OFF by default.
# Enabling requires a recorded BAA reference; local/CI use the mock adapter.
VENDOR_AI_ENABLED=false
VENDOR_AI_ADAPTER=mock
VENDOR_AI_BASE_URL=https://vendor.example.test
VENDOR_AI_API_KEY=change-me-vendor-key
VENDOR_AI_BAA_REFERENCE=
```
