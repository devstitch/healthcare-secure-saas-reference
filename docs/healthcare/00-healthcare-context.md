# H00 — Healthcare Context & HIPAA Essentials

> **Engineering reference, not legal advice.** This document explains HIPAA concepts so engineers can recognise healthcare-data risk and translate requirements into controls. Whether HIPAA applies, who is a covered entity or business associate, and what a BAA must say are **legal/compliance decisions** made by the client and counsel — see [01-compliance-boundary-and-discovery.md](01-compliance-boundary-and-discovery.md).

## 1. The scenario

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

The Week 1 roles map to new ones: `CUSTOMER → PATIENT`, `TEAM → CLINICIAN`; new roles `FRONT_DESK` and `PRIVACY_OFFICER` are added ([ADR-006](../adr/ADR-006-healthcare-domain-model.md)).

## 2. Key terms

| Term | Meaning (engineering view) | In SecureFlow |
|---|---|---|
| **PHI** | Individually identifiable health information held or transmitted by a covered entity or business associate — health condition, care, or payment, linked to a person | Name + appointment, intake answers, lab results, insurance card, MRN |
| **ePHI** | PHI in electronic form — created, received, maintained or transmitted electronically. The HIPAA **Security Rule** applies to ePHI | Everything SecureFlow stores or sends about patients |
| **Covered Entity (CE)** | Health plans, clearinghouses, and providers that conduct certain electronic transactions | The clinic (our client) — *client/legal confirms* |
| **Business Associate (BA)** | A person/organization that creates, receives, maintains or transmits PHI **on behalf of** a CE | DevStitch when it hosts/operates SecureFlow for the clinic; cloud, storage, AI vendors — *client/legal confirms* |
| **Subcontractor (BA of a BA)** | A vendor that handles PHI for a BA | Cloud hosting, managed DB, AI vendor used by DevStitch |
| **BAA** | Contract required before a BA (or subcontractor) handles PHI; sets permitted uses, safeguards, breach reporting | Must exist for every vendor in the PHI path — [07](07-vendor-boundaries-baa.md) |
| **Minimum Necessary** | Use/disclose/request only the PHI needed for the purpose; limit workforce access by role | Role views, category restrictions, vendor payload minimisation |
| **De-identified data** | Not PHI if de-identified by **Safe Harbor** (remove 18 identifier types and no actual knowledge of re-identification) or **Expert Determination** | Not used in Week 2; vendor payloads are *minimised*, not de-identified |
| **Unsecured PHI** | PHI not rendered unusable/unreadable/indecipherable (e.g. by encryption per HHS guidance) — drives breach-notification analysis | Why encryption at rest/in transit matters beyond "good practice" |

Notes worth remembering:
- Removing *parts* of identifiers (initials, last four digits) does **not** meet Safe Harbor; HHS guidance treats derivatives of listed identifiers as identifiers. Masked values such as `•••• 4417` are therefore still PHI.
- A cloud provider that stores only **encrypted** ePHI and has no key is **still a business associate** according to HHS ("no-view services"). Encryption reduces risk; it does not remove the BAA requirement.

## 3. HIPAA rules that shape engineering

| Rule | What it means for us |
|---|---|
| **Privacy Rule** | Permitted uses/disclosures, Minimum Necessary, patient rights (e.g. access). Drives role views and vendor payloads |
| **Security Rule** (45 CFR Part 164 Subpart C) | Risk-based, technology-neutral safeguards for ePHI: **administrative**, **physical**, **technical** |
| **Breach Notification Rule** | What happens after unauthorised access to unsecured PHI; engineers detect and escalate, compliance decides |

### Security Rule technical safeguards (45 CFR 164.312)

| Standard | Key implementation specs | SecureFlow controls |
|---|---|---|
| **Access control** | Unique user ID (R), emergency access procedure (R), automatic logoff (A), encryption/decryption (A) | Per-user accounts, care-team ABAC, emergency access, 15-min staff idle logoff, field encryption |
| **Audit controls** | Record and examine activity in systems containing ePHI | PHI access audit events, hash-chained log, privacy-officer review |
| **Integrity** | Protect ePHI from improper alteration/destruction; mechanism to corroborate it | Immutable intake versions, hashes, optimistic locking, audit chain verify |
| **Person or entity authentication** | Verify identity of the person/entity seeking access | Passwords + TOTP MFA for workforce, step-up for admin actions |
| **Transmission security** | Guard ePHI in transit; integrity controls (A), encryption (A) | TLS everywhere incl. DB/storage/vendor, HSTS, no PHI in URLs |

(R) = required, (A) = addressable. **Addressable is not optional**: the organisation must assess it and implement it, implement an equivalent alternative, or document why it is not reasonable. In SecureFlow we implement all addressable technical specifications.

Administrative safeguards (risk analysis, workforce security, training, incident procedures, contingency plans, BA contracts) and physical safeguards (facility, workstation, device/media) are mostly organisational; [12-hipaa-safeguards-mapping.md](12-hipaa-safeguards-mapping.md) shows which parts engineering supports.

## 4. Regulatory status to keep in mind

- HHS/OCR published a **proposed** overhaul of the Security Rule in January 2025 (NPRM). As of mid-2026 the final action was moved to a projected **July 2027**, and the **current Security Rule remains in force**. Track it, but design to the current rule; many proposed items (MFA, encryption, asset inventory, network maps) are already in this design as good practice.
- Breach notification timelines (for context only — compliance owns them): individual notice without unreasonable delay and no later than 60 days after discovery; a BA notifies the CE no later than 60 days; HHS (and media for >500 residents of a state/jurisdiction) as specified by the rule.

## 5. Primary references (use these, not AI summaries)

- HHS — Summary of the HIPAA Security Rule: https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html
- eCFR — 45 CFR 164.312 Technical safeguards: https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-C/section-164.312
- HHS — Guidance on Risk Analysis: https://www.hhs.gov/hipaa/for-professionals/security/guidance/guidance-risk-analysis/index.html
- HHS — Minimum Necessary Requirement: https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/minimum-necessary-requirement/index.html
- HHS — Guidance on HIPAA & Cloud Computing: https://www.hhs.gov/hipaa/for-professionals/special-topics/cloud-computing/index.html
- HHS — De-identification guidance: https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html
- HHS — Breach Notification Rule: https://www.hhs.gov/hipaa/for-professionals/breach-notification/index.html
- HHS — Business Associates: https://www.hhs.gov/hipaa/for-professionals/privacy/guidance/business-associates/index.html
- HHS — HIPAA regulatory initiatives (Security Rule NPRM status): https://www.hhs.gov/hipaa/for-professionals/regulatory-initiatives/index.html
