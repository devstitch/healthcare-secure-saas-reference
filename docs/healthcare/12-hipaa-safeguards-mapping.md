# H12 — HIPAA Safeguards → Engineering Controls → Evidence

This table shows how SecureFlow **supports** Security Rule standards. It is not a compliance attestation. "Org" = mainly an organisational responsibility of the client and/or DevStitch as a company.

## 1. Technical safeguards (45 CFR 164.312)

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

## 2. Administrative safeguards (164.308) — engineering support

| Standard | Org / Eng | Engineering support |
|---|---|---|
| Security management process: risk analysis, risk management | Both | Technical risk register ([11](11-risk-analysis.md)) |
| Information system activity review | Both | Audit explorer, alerts, PO review queue |
| Assigned security responsibility | Org | Named security/privacy officer roles in the app |
| Workforce security / information access management | Both | Roles, care-team assignment, immediate de-provisioning |
| Security awareness & training | Org | Login warning banner text (configurable), docs |
| Log-in monitoring, password management | Eng | Failed login audit/alerts, password rules, MFA |
| Security incident procedures | Both | Runbook ([10](10-incident-breach-escalation.md)), detection rules |
| Contingency plan: backup, disaster recovery, emergency mode, testing | Both | Backups, restore tests, runbooks ([09](09-backup-retention-deletion.md)) |
| Evaluation | Both | Week audits (A-/B-reviews), ASVS mapping |
| Business associate contracts | Org | Vendor inventory, BAA gate in code ([07](07-vendor-boundaries-baa.md)) |

## 3. Physical safeguards (164.310) — mostly cloud provider + client

| Standard | Who | Engineering support |
|---|---|---|
| Facility access controls | Cloud provider (data centres) + client offices | Use providers under BAA |
| Workstation use & security | Client / DevStitch IT | Auto logoff, privacy blur, no PHI in browser storage |
| Device and media controls (disposal, re-use, accountability, backup) | Both | No PHI on developer machines; synthetic data; encrypted backups; deletion workflow |

## 4. Organisational / documentation (164.314, 164.316)

Policies, procedures and required documentation are maintained by the client and DevStitch; this repository's docs, ADRs and review reports are engineering evidence. Required Security Rule documentation is retained for six years (164.316(b)(2)).
