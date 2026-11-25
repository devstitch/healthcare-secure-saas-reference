# H07 — Vendor Boundaries, BAAs & the External ePHI Service

Any third party that creates, receives, maintains or transmits PHI on our behalf is a business associate (or subcontractor) and needs a BAA **before** PHI reaches it. HHS guidance is explicit that a cloud provider storing only encrypted ePHI without the key is still a business associate. Engineering keeps an accurate inventory and makes it technically impossible to send PHI to a vendor without a recorded BAA.

## 1. Vendor inventory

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

A vendor not in this table must not receive any data. Adding one requires the [vendor review checklist](../checklists/vendor-review.md) and an ADR.

## 2. The external ePHI service: AI intake summary

**Purpose:** a clinician on the care team can ask for a short summary of a long intake (symptoms, medications, allergies, history) to prepare for the visit. This is the one place ePHI intentionally leaves SecureFlow in Week 2.

### Design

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

### Controls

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

## 3. Email reminders (a boundary we deliberately keep PHI-free)

Template: *"You have an upcoming appointment. Sign in to your patient portal to view details."* — no clinician name, no visit type, no date/time, no clinic specialty in the subject. Even so, the recipient's email address and the sender identity can reveal a provider relationship; whether a BAA is needed for the email provider is decision **D-04**.

## 4. Questions every vendor review answers

1. What data will it receive (field list), and can we send less?
2. Is a BAA in place (reference) — or confirmed unnecessary by compliance (reference)?
3. Retention, training use, region, subprocessors?
4. How do we turn it off, and what happens to data already sent?
5. How is each disclosure recorded?
