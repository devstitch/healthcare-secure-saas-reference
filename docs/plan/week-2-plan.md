# Week 2 Plan — Healthcare / HIPAA Engineering

## Objective

Extend SecureFlow into a healthcare intake system and show how the Week 1 baseline changes when the product handles PHI/ePHI: where ePHI enters, moves, is stored, is accessed and leaves, and which engineering controls protect it — while keeping legal/compliance decisions with the client.

## Topics → where they live

| Topic | Doc |
|---|---|
| PHI vs ePHI, CE vs BA, BAAs | [H00](../healthcare/00-healthcare-context.md), [H07](../healthcare/07-vendor-boundaries-baa.md) |
| Minimum Necessary | [H02 §3](../healthcare/02-phi-inventory-classification.md), [H04](../healthcare/04-access-control-iam.md) |
| Administrative, physical, technical safeguards | [H12](../healthcare/12-hipaa-safeguards-mapping.md) |
| Risk analysis | [H11](../healthcare/11-risk-analysis.md) |
| Access control, least privilege, authentication, admin access | [H04](../healthcare/04-access-control-iam.md) |
| Audit controls | [H06](../healthcare/06-audit-controls.md) |
| Integrity | [H05 §5](../healthcare/05-security-controls.md) |
| Transmission security, encryption, storage | [H05 §1–2](../healthcare/05-security-controls.md) |
| Logging and redaction | [H05 §3](../healthcare/05-security-controls.md) |
| Document handling | [H05 §4](../healthcare/05-security-controls.md) |
| Production access | [H08](../healthcare/08-production-access.md) |
| Backups, recovery, retention, deletion | [H09](../healthcare/09-backup-retention-deletion.md) |
| Incident / breach escalation | [H10](../healthcare/10-incident-breach-escalation.md) |
| Vendor review (cloud, email, analytics, AI, storage, monitoring) | [H07](../healthcare/07-vendor-boundaries-baa.md) |

## Workstreams

| Workstream | Scope |
|---|---|
| Product & compliance discovery | Healthcare information handled, discovery questions, CE/BA/BAA questions, decision log, vendor responsibilities |
| Architecture & technical risk | ePHI data flow, boundaries, IAM model, audit design, storage, production access, vendor boundaries, risk register, reviews |
| Server | Data model, policy v2, MFA, audit v2, patients, care team, appointments, intakes, documents, notes, emergency access, vendor gateway, retention, HC test suite, CI |
| UI | Role-specific healthcare screens, MFA, masking, document viewer, emergency-access UX, privacy-officer tools, session/privacy-screen behaviour, e2e |
| QA | HC-01..HC-30 attack tests, manual misuse testing, evidence pack |

## Day-by-day

| Day | Discovery | Architecture | Server | UI | QA |
|---|---|---|---|---|---|
| Mon | Terminology, discovery questions, decision log | Data flow, PHI inventory, IAM matrix, ADR-006/006 | Data model, config/keys, MFA | Role layouts, MFA UI | HC criteria, fixtures |
| Tue | Vendor inventory with responsibilities | Audit + vendor designs (ADR-008/009) | Policy v2, audit v2, patients, care team | Patient portal, front desk search & scheduling | Cross-patient & role tests |
| Wed | Retention/access questions with client | Mid-week safeguards review | Appointments, intakes, documents, notes | Clinician chart, intake review, documents | Document & leakage tests |
| Thu | BAA/compliance decision points summary | Risk register, production-access demo | Emergency access, vendor gateway, retention | Emergency access, AI summary UX, privacy-officer tools | Audit completeness & integrity, full pass |
| Fri | Demo framing: engineering vs compliance | Final audit, sign-off | HC suite + CI | Hardening, e2e, demo | Evidence pack, live bypass attempts |

## Friday demo (45 min)

| Time | Segment |
|---|---|
| 5 min | Scenario; what ePHI the product handles; CE/BA/BAA questions and decisions pending with the client |
| 10 min | Healthcare data-flow diagram: enters → moves → stored → accessed → leaves; trust boundaries; vendor boundary |
| 10 min | Who can access what and why: patient, front desk, clinician (care team), admin, privacy officer; emergency access |
| 10 min | Live: audit of view/change/download/share; patient access report; hash-chain verification; bypass attempts (cross-patient, wrong role, admin reading clinical data, vendor without BAA) |
| 5 min | Retention, production access, incident escalation |
| 5 min | What engineering implemented vs what compliance/legal must decide; Week 3 next steps |

## Definition of Done

- [ ] HC-01..HC-30 automated and green; Week 1 AC-01..AC-22 still green.
- [ ] Every healthcare endpoint in [H13](../healthcare/13-api-data-model.md) follows R1–R27.
- [ ] Every PHI field in the inventory; every role view matches the minimum-necessary table.
- [ ] Every PHI read/change/download/share audited; chain verifies.
- [ ] Vendor gateway is the only outbound path; BAA gate proven.
- [ ] Data-flow diagram, risk register, safeguards mapping and decision log complete.
- [ ] Production-access and restore procedures demonstrated with synthetic data.
