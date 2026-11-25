# H11 — Technical Risk Analysis

The Security Rule requires an accurate and thorough assessment of risks and vulnerabilities to the confidentiality, integrity and availability of ePHI (164.308(a)(1)(ii)(A)), followed by risk management. It does not prescribe a method; HHS points to NIST SP 800-30 and the ONC/OCR Security Risk Assessment tool. This register is the **technical** input for SecureFlow; the client owns the enterprise risk analysis and risk acceptance.

## 1. Method

- **Scope:** every place ePHI is created, received, maintained or transmitted ([03](03-ephi-data-flow.md)).
- **Likelihood** (1–5) × **Impact** (1–5) = score. 15+ high, 8–14 medium, ≤ 7 low.
- For each risk: existing controls, residual score, decision (mitigate / accept with owner role / transfer), evidence (test ID).
- Review when a new feature, vendor or boundary is added, and at least before each release.

## 2. Register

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

## 3. Accepted / deferred risks (need client sign-off)

| Risk | Reason | Owner role |
|---|---|---|
| No per-patient keys (no crypto-shredding) | Complexity; backups age out | Client security officer |
| Single region | Cost | Client |
| Malware scanning stub until ClamAV lands | Time | Engineering lead |
