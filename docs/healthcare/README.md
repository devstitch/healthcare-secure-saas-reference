# SecureFlow — Healthcare Module (Week 2: Healthcare / HIPAA Engineering)

Week 2 continues the Week 1 reference project with a healthcare scenario: SecureFlow is used by a clinic to manage patient intake. The goal is to **recognise healthcare-data risk and translate HIPAA requirements into practical engineering controls** — not to make legal determinations.

> Engineering reference, not legal advice. Compliance and legal decisions are listed in [01](01-compliance-boundary-and-discovery.md).

## Read in this order

| Doc | What it answers |
|---|---|
| [00-healthcare-context.md](00-healthcare-context.md) | Scenario; PHI vs ePHI; CE vs BA; BAAs; Minimum Necessary; Security Rule safeguards; regulatory status; primary HHS sources |
| [01-compliance-boundary-and-discovery.md](01-compliance-boundary-and-discovery.md) | What engineering decides vs what client/legal decides; discovery questions; decision log |
| [02-phi-inventory-classification.md](02-phi-inventory-classification.md) | Every PHI field, its class, storage, and the minimum-necessary view per role |
| [03-ephi-data-flow.md](03-ephi-data-flow.md) | **Where ePHI enters, moves, is stored, is accessed and leaves** — diagram, boundaries, flows HF-1..HF-6 |
| [04-access-control-iam.md](04-access-control-iam.md) | Five roles, care-team ABAC, matrix, MFA, step-up, emergency access, automatic logoff |
| [05-security-controls.md](05-security-controls.md) | Transmission security, encryption & keys, logging/redaction, documents, integrity, sessions |
| [06-audit-controls.md](06-audit-controls.md) | Who viewed/changed/downloaded/shared; hash-chained audit; access reports; alerts |
| [07-vendor-boundaries-baa.md](07-vendor-boundaries-baa.md) | Vendor inventory; BAA gate; the external ePHI service (AI intake summary); email without PHI |
| [08-production-access.md](08-production-access.md) | No standing access; break-glass for operators; service identities |
| [09-backup-retention-deletion.md](09-backup-retention-deletion.md) | Backups, restore tests, retention policy, legal hold, verified deletion |
| [10-incident-breach-escalation.md](10-incident-breach-escalation.md) | Detect, contain, preserve, escalate — engineering never decides "breach" |
| [11-risk-analysis.md](11-risk-analysis.md) | Technical risk register (R-01..R-20) |
| [12-hipaa-safeguards-mapping.md](12-hipaa-safeguards-mapping.md) | Administrative, physical, technical safeguards → controls → evidence |
| [13-api-data-model.md](13-api-data-model.md) | Healthcare endpoints, state machines, data model, seed |
| [14-implementation-rules.md](14-implementation-rules.md) | Rules R16–R27 and PR checklist additions |
| [15-hipaa-acceptance-criteria.md](15-hipaa-acceptance-criteria.md) | HC-01..HC-30 security tests |

Also: [Week 2 plan](../plan/week-2-plan.md) · ADRs [006](../adr/ADR-006-healthcare-domain-model.md)–[010](../adr/ADR-010-audit-hash-chain.md) · checklists: [PHI field](../checklists/phi-field.md), [vendor review](../checklists/vendor-review.md), [production access](../checklists/production-access-request.md), [emergency access review](../checklists/emergency-access-review.md).

## Friday questions this module answers

| Question | Where |
|---|---|
| Where does ePHI exist in the application? | [02](02-phi-inventory-classification.md), [03](03-ephi-data-flow.md) |
| Show the healthcare data-flow diagram | [03 §1](03-ephi-data-flow.md) |
| Who can access what, and why? | [04](04-access-control-iam.md), [02 §3](02-phi-inventory-classification.md) |
| How are sensitive actions auditable? | [06](06-audit-controls.md) |
| Can patient/role restrictions be bypassed? | [15](15-hipaa-acceptance-criteria.md) + QA evidence |
| Which third parties may receive ePHI? | [07](07-vendor-boundaries-baa.md) |
| Where is a BAA or client compliance decision needed? | [01](01-compliance-boundary-and-discovery.md), [07](07-vendor-boundaries-baa.md) |
| What is engineering vs legal/compliance? | [01 §1](01-compliance-boundary-and-discovery.md) |
