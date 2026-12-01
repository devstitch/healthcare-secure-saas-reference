# healthcare-secure-saas-reference


https://github.com/user-attachments/assets/b014bf8d-0d81-4813-9111-3d74b01b1f09


> **Secure healthcare SaaS reference with RBAC, PHI/ePHI handling, audit trails, private data/files, and HIPAA-aware controls.**
> Every safeguard is mapped to a HIPAA standard and proven by an automated test in CI.
> All data in this repository is synthetic.

**healthcare-secure-saas-reference** is a deployable reference app: a clinic's patient-intake system built as **one Next.js application**. Patients complete intake forms before their visit. The front desk registers and schedules them. Clinicians review the chart. A privacy officer reviews every access to protected health information (PHI).

**The goal is provable security, not feature depth.** Every control that protects electronic PHI (ePHI) has a test that fails if the control is removed.

## At a glance

| | What it means here | Details |
|---|---|---|
| **RBAC** | Five roles (patient, front desk, clinician, administrator, privacy officer). Care-team access control on top: a clinician opens a chart only for patients on their care team, or through audited emergency access. One central policy module, with deny by default | [Roles](#roles) · [Minimum necessary](#hipaa-privacy-rule-minimum-necessary-45-cfr-164502b) |
| **PHI/ePHI handling** | Every PHI field is classified, gets a minimum-necessary view per role, and is encrypted at field level (AES-256-GCM). PHI never appears in URLs, page titles, logs or browser storage | [PHI end to end](#how-phi-is-protected-end-to-end) |
| **Audit trails** | Every PHI view, search, change, download, share and denial is audited *before* data is returned, and fails closed. The log is append-only and hash-chained, with a privacy-officer explorer, access reports and alerts | [Technical safeguards](#hipaa-security-rule-technical-safeguards-45-cfr-164312) |
| **Private data/files** | Documents are checked by content and stored in a private bucket, downloaded only through short-lived signed URLs. Least-privilege database roles. PHI leaves only through a vendor gateway that requires a recorded BAA | [Business associates](#business-associates-and-phi-disclosures) |
| **HIPAA-aware controls** | Security Rule technical safeguards (164.312) and the Privacy Rule's minimum-necessary standard, mapped to controls and HC-01..HC-30 tests, with a clear split between engineering and clinic responsibilities | [Compliance scope](#hipaa-compliance-what-this-project-does-and-doesnt-cover) |

---

## HIPAA compliance: what this project does and doesn't cover

HIPAA has no official certification. A clinic (the covered entity) is compliant when its people, policies, contracts **and** systems together meet the Privacy, Security and Breach Notification Rules.

**healthcare-secure-saas-reference covers the technology side.** It implements the technical safeguards and gives evidence for the administrative ones. The organisational side stays with the clinic, as the table below shows.

| healthcare-secure-saas-reference provides (engineering) | The clinic provides (organisation) |
|---|---|
| Access control, MFA, audit controls, integrity, encryption, transmission security | A signed **Business Associate Agreement (BAA)** with every vendor that touches PHI, including the hosting provider |
| Minimum-necessary views for every role | Security risk analysis and risk-management plan |
| Audit log, access reports, emergency-access review queue, alerts | A named privacy officer and security officer, and workforce training and sanctions |
| Retention job, legal hold, verified deletion, backup and restore runbooks | Retention periods, legal policies and patient-rights procedures |
| Incident detection and escalation runbook | The final determination on any **potential** breach, and any notifications |

Open compliance decisions are tracked in the decision log, [docs/healthcare/01](docs/healthcare/01-compliance-boundary-and-discovery.md) §3. Engineering never decides them in code.

---

## HIPAA Security Rule: technical safeguards (45 CFR 164.312)

| Standard | How healthcare-secure-saas-reference supports it | Tests |
|---|---|---|
| **Access control:** unique user identification | An individual account for every person, with no shared logins | HC-10 |
| **Access control:** emergency access procedure | A clinician outside the care team gets emergency access only with a written reason. Grants last 30 minutes, one is active at a time, every view is flagged, and the privacy officer must review it within 72 h | HC-08, HC-09, D08-T1..T3 |
| **Access control:** automatic logoff | Staff are signed out after 15 min idle, patients after 30 min; every session ends after 8 h | HC-24 |
| **Access control:** encryption and decryption | AES-256-GCM field encryption with a versioned keyring for clinical content, insurance IDs, notes and AI summaries; private, encrypted object storage | HC-21 |
| **Audit controls** | Every PHI view, list, search, change, download, share and denial is audited **before** data is returned, and the request fails closed if the audit write fails. The log is append-only and hash-chained | HC-12, HC-13 |
| **Integrity** | Immutable intake and note versions, SHA-256 content hashes, optimistic locking and database constraints | HC-15, HC-16 |
| **Person or entity authentication** | Argon2id passwords, mandatory TOTP MFA for all staff, and step-up (password plus a fresh code) for sensitive admin actions | HC-10, HC-11 |
| **Transmission security** | TLS 1.2+ and HSTS in production, `verify-full` TLS to the database, short-lived signed URLs for documents | HC-20 |

Administrative and physical safeguards (164.308, 164.310) are mapped in [docs/healthcare/12](docs/healthcare/12-hipaa-safeguards-mapping.md).

## HIPAA Privacy Rule: minimum necessary (45 CFR 164.502(b))

Each role sees only what its job needs. This is enforced on the server by role-specific data transfer objects (DTOs), not hidden in the UI.

| Data | Patient | Front desk | Clinician (care team) | Admin | Privacy officer |
|---|---|---|---|---|---|
| Name, MRN | Own | ✔ | ✔ | ✔ (to assign) | ✔ (in audit) |
| Date of birth, contact, address | Own | ✔ | ✔ | ✘ | ✘ |
| Insurance member ID | Last 4 | Last 4 + reveal with reason | Last 4 | ✘ | ✘ |
| Intake clinical answers | Own | **Status only** | ✔ | ✘ | ✘ |
| Clinical notes and documents | Shared only | ✘ | ✔ | ✘ | ✘ |
| PHI access audit | Own access report | ✘ | ✘ | ✘ (security events only) | ✔ |

A clinician who is **not** on the care team gets "not found", the same response as a record that doesn't exist, unless they use emergency access. The full matrix is in [docs/healthcare/02](docs/healthcare/02-phi-inventory-classification.md) §3.

## Business associates and PHI disclosures

PHI leaves the system **only** through the vendor gateway, which:
- refuses any vendor without a **recorded BAA**;
- sends minimised fields only (never name, MRN, contact details or IDs);
- writes every disclosure to a disclosure log.

The optional AI intake summary is **off by default** (`VENDOR_AI_ENABLED=false`). Reminder emails contain no PHI. See [docs/healthcare/07](docs/healthcare/07-vendor-boundaries-baa.md).

## How PHI is protected, end to end

| Stage | Controls |
|---|---|
| **Enters** | Strict server-side validation with unknown fields rejected; document type checked by content (magic bytes) |
| **Stored** | Field-level encryption, a private bucket, least-privilege database roles (the app account can't change the schema or audit log) |
| **Accessed** | Central policy module, care-team access control, MFA, audit-before-data |
| **Shown** | No PHI in URLs, page titles, logs, analytics or browser storage; `no-store` caching; strict CSP |
| **Leaves** | Vendor gateway with the BAA check and minimisation, plus a disclosure log |
| **Deleted** | Retention policy job, legal hold, verified deletion; audit kept for 6 years |

Details: [ePHI data flow](docs/healthcare/03-ephi-data-flow.md) · [security controls](docs/healthcare/05-security-controls.md) · [audit controls](docs/healthcare/06-audit-controls.md) · [backup, retention and deletion](docs/healthcare/09-backup-retention-deletion.md) · [incident escalation](docs/healthcare/10-incident-breach-escalation.md)

## Evidence

| Evidence | Where |
|---|---|
| 30 HIPAA acceptance criteria (HC-01..HC-30) | [docs/healthcare/15](docs/healthcare/15-hipaa-acceptance-criteria.md) · `tests/security/healthcare` |
| 1,200+ unit and integration tests, attack-style security suite, component tests | `tests/unit`, `tests/integration`, `tests/security`, `tests/web` |
| End-to-end role journeys in a real browser, including accessibility (axe) | `tests/e2e` |
| CI on every change: secret scanning (gitleaks), SAST (CodeQL), dependency audit, container scan (Trivy) | [.github/workflows](.github/workflows) · [docs/12](docs/12-secure-sdlc-ci.md) |
| Technical risk register and HIPAA safeguards mapping | [docs/healthcare/11](docs/healthcare/11-risk-analysis.md) · [docs/healthcare/12](docs/healthcare/12-hipaa-safeguards-mapping.md) |
| Architecture decisions | [docs/adr](docs/adr) (ADR-006..ADR-011) |

---

## Roles

| Role | Does | Never |
|---|---|---|
| **Patient** | Requests appointments, completes the intake, manages their own profile and documents, sees who accessed their record | Sees another patient's data |
| **Front desk** | Searches and registers patients, schedules and checks them in, manages ID and insurance documents | Sees clinical content |
| **Clinician** | Reviews the charts of care-team patients; reviews and amends intakes; writes notes; shares documents | Opens charts outside the care team without audited emergency access |
| **Administrator** | Manages users, care teams and legal holds (with step-up) | Sees DOB, contact details or clinical data; edits the audit log |
| **Privacy officer** | Uses the audit explorer, emergency-access review, patient access reports and alerts | Treats patients or edits records |

## Tech stack

One **Next.js (App Router) + TypeScript** application, with UI and API in a single codebase. It uses PostgreSQL (Prisma), S3-compatible storage (MinIO locally), Zod, pino, Vitest, Playwright, Docker Compose and GitHub Actions. See [docs/03-architecture.md](docs/03-architecture.md).

## Quick start

Requires Node.js 22+ and Docker Desktop (or another Docker Engine with the Compose plugin).

```bash
# 1. Configuration (local values only; never commit .env)
cp .env.example .env
#    Generate each 32-byte key below and put it in .env:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
#    FIELD_ENCRYPTION_KEYRING={"v1":"<key>"}   FIELD_ENCRYPTION_KEY_VERSION=v1   MFA_SECRET_KEY_VERSION=v1
#    AUDIT_SEARCH_HMAC_KEY=<another key>
#    The passwords in DATABASE_URL / DATABASE_MIGRATOR_URL must match SF_APP_PASSWORD / SF_MIGRATOR_PASSWORD.

# 2. Dependencies
npm ci

# 3. Infrastructure: Postgres (roles sf_app + sf_migrator) and a private MinIO bucket
docker compose up -d --wait db minio
docker compose up minio-init

# 4. Schema and synthetic data (run as sf_migrator)
npm run db:migrate
SEED_PASSWORD=<choose-12+-chars> npm run db:seed   # all demo logins use this password

# 5. Run
npm run dev                   # http://localhost:3000
```

### Demo accounts (synthetic)

| Role | Email |
|---|---|
| Patient | `pt-a@example.test` · `pt-b@example.test` · `pt-c@example.test` |
| Front desk | `fd-1@example.test` |
| Clinician | `cl-1@example.test` (care team for PT-A, PT-B) · `cl-2@example.test` (PT-C only) |
| Administrator | `ad-1@example.test` |
| Privacy officer | `po-1@example.test` |

Staff accounts set up MFA (an authenticator app) on first sign-in. Values such as `PHI-CANARY-NAME` are deliberate canaries that the tests scan for in logs, URLs and the browser.

### Tests

```bash
npm run docker:test:up        # separate Postgres :5433 + MinIO :9002
DATABASE_MIGRATOR_URL=postgresql://sf_migrator:test-migrator@127.0.0.1:5433/secureflow_test npm run db:migrate
npm run lint && npm run typecheck
npm test                      # unit + integration
npm run test:web              # component tests
npm run test:security         # attack suite, incl. HIPAA HC tests (test:security:healthcare for HC only)
npm run test:e2e              # Playwright role journeys + accessibility
npm run check:bundle          # no server code or secrets in the browser bundle
npm run docker:test:down
```

## Repository layout

```
src/app            Pages (Server Components) and Route Handlers under /api
src/server         Server-only: config, auth, policy, services, audit, crypto, storage, vendors
src/shared         Zod schemas shared by client and server
src/client         Browser API client
src/components     UI components per role (portal, desk, care, admin, privacy)
prisma/            Schema, migrations, synthetic seed
tests/             unit, integration, web, security (incl. healthcare HC-01..HC-30), e2e
docs/              Architecture, security spec, healthcare/HIPAA module, ADRs, checklists
```

Start with the healthcare module index: **[docs/healthcare/README.md](docs/healthcare/README.md)** · general docs: [docs/README.md](docs/README.md)

## Disclaimer

healthcare-secure-saas-reference is an engineering reference implementation. It is **not legal advice**, and it is not certified by HHS or any third party (HHS does not certify HIPAA compliance). A clinic that deploys it remains responsible for its own risk analysis, BAAs, policies, training and breach determinations. All data in this repository is synthetic.

## Security

Found a problem? See [SECURITY.md](SECURITY.md).

## License

MIT
