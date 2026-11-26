# H14 — Healthcare Implementation Rules (R16–R27)

Week 1 rules R1–R15 ([11-implementation-rules.md](../11-implementation-rules.md)) still apply. These add the healthcare requirements. Every PR touching healthcare code is reviewed against both sets.

| Rule | Requirement |
|---|---|
| **R16** | Clinical access is decided by **active care-team membership** (or an active emergency grant) loaded on the server. Lists are scoped in the SQL query. |
| **R17** | Each role gets its own **minimum-necessary DTO**; front desk, admin and privacy officer DTOs contain no clinical content. Fields are added to a DTO only if [H02 §3](02-phi-inventory-classification.md) allows it. |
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

## PR checklist additions

- [ ] Which PHI does this change read, write or send? Is it in the [PHI inventory](02-phi-inventory-classification.md)?
- [ ] Is the minimum-necessary view respected for **every** role (including front desk, admin, privacy officer)?
- [ ] Is every PHI read and change audited with the right action, `patientId`, and no PHI values?
- [ ] Could a clinician not on the care team reach this data by changing an ID?
- [ ] Does anything leave the system? If so, is it through the vendor gateway with a disclosure record?
- [ ] Are tests named with the HC-ID they cover?

## Anti-patterns to reject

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
