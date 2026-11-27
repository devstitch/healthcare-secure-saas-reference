# H01 — Compliance Boundary & Discovery Questions

The team's job is to **implement engineering controls**. Deciding whether something is legally required, whether a disclosure is permitted, or whether an incident is a reportable breach belongs to the **client's privacy/compliance function and counsel**. This document keeps those two things separate.

## 1. Who decides what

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

## 2. Discovery questions for the client (product owner runs these)

### Roles in the arrangement
1. Is your organisation a HIPAA covered entity? Which entity (legal name) will sign agreements?
2. Will DevStitch host, operate or support the system (making it a business associate), or only build software you host?
3. Which of your staff roles need access, and to which data (front desk, clinicians, billing, admins, privacy officer)?

### Data
4. Which data will the product handle (demographics, insurance, clinical intake, lab results, imaging, notes)? Any **especially sensitive** categories — substance-use treatment records (42 CFR Part 2), behavioural health, reproductive health, HIV, genetic data, minors?
5. Where does the data come from (patient portal, staff entry, EHR integration, fax/scan) and where must it go (EHR, billing, labs)?
6. What is the minimum each role needs? Can any data be omitted entirely?

### Vendors and BAAs
7. Which vendors are you already under BAA with (cloud, email, SMS, telehealth)? Do you require us to use them?
8. Are AI/LLM services acceptable? Under which conditions (BAA, zero data retention, region, no training)?
9. Are analytics, session replay or error-tracking tools allowed on authenticated pages? (Our default: **no** on any page that displays PHI.)

### Access and operations
10. Who approves production data access, for how long, and how is it recorded?
11. What are your expectations for MFA, session timeout, and emergency ("break-glass") access?
12. Who is the privacy officer / security officer we escalate to? What is the contact path out of hours?

### Retention, backups, deletion
13. How long must each record type be kept? Do legal holds apply?
14. What are your recovery-time and recovery-point expectations? How often should restores be tested?
15. What happens to data when the contract ends (return, deletion, certification)?

### Incidents
16. Within how many hours must we notify you of a suspected security incident (as written in the BAA)?
17. What information do you need in the first notice?

### Patient-facing
18. Should patients see who accessed their record? Download their data? Request amendments in-app?
19. Are email/SMS reminders allowed, and what may they contain?

## 3. Decision log (fill during discovery)

| # | Question | Decision | Decided by (role) | Date | Engineering impact |
|---|---|---|---|---|---|
| D-01 | Is an AI intake-summary vendor allowed? | *pending* | Client privacy officer | | Feature flag stays off until BAA recorded |
| D-02 | Staff idle timeout | *pending* (default 15 min) | Client security officer | | Config `STAFF_IDLE_TIMEOUT_MIN` |
| D-03 | Retention for intake records | *pending* | Client counsel | | Retention policy table |
| D-04 | Email reminders content | *pending* (default: no PHI) | Client privacy officer | | Template |
| D-05 | Incident notice window to client | *pending* | Client + DevStitch contract | | Runbook SLA |
| D-06 | Minimum-necessary table (docs/healthcare/02 §3), incl. admin patient lookup | Approved; admin lookup is exact name + MRN only and admins see the legal-hold flag ([ADR-011](../adr/ADR-011-admin-patient-lookup.md)) | Architecture review (Asad) | 2026-11-27 | `POST /api/admin/patients/lookup`; ADR011-T1..T6, J21-T8 |
| D-07 | Patient session timeouts | 30 min idle, 8 h absolute | Architecture review (Asad) | 2026-11-27 | `PATIENT_IDLE_TIMEOUT_MIN`, `ABSOLUTE_TTL_MS` |
| D-08 | Emergency access window, review deadline, alert | 30 min grant; privacy officer reviews within 72 h; alert at > 2 grants per user per week | Architecture review (Asad) | 2026-11-27 | `GRANT_MS`; `EMERGENCY_REVIEW_OVERDUE` alert (D08-T1..T3); `EMERGENCY_WEEKLY` |
| D-09 | Step-up window | 5 min | Architecture review (Asad) | 2026-11-27 | `STEP_UP_TTL_MS` |
| D-10 | Audit log retention | 6 years (2190 days), then flagged for review, never auto-deleted. Whether audit logs fall under the client's documentation policy is still the client's call (docs/healthcare/06 §5) | Architecture review (Asad) | 2026-11-27 | `config/retention-policy.json` `auditEvent` |
| D-11 | Free-text reasons in audit rows | Emergency-access reason stays on the grant only; the audit row stores no free text. Intake/note amend, legal-hold and insurance-reveal reasons: *pending* | Architecture review (Asad) | 2026-11-27 | D11-T1 |
| D-12 | Who may set/release a legal hold | Admin and privacy officer, both with step-up and a reason | Architecture review (Asad) | 2026-11-27 | `/api/admin/patients/[id]/legal-hold` |

## 4. Language rules

- Write "this control **supports** the access-control standard", not "this makes us HIPAA compliant".
- Write "**potential** incident — escalated for determination", not "breach" or "not a breach".
- Never state that a vendor is "HIPAA compliant"; state whether a BAA is **recorded** and what data flows to it.
