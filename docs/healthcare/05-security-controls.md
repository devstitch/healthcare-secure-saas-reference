# H05 — Security Controls for ePHI

Transmission security, encryption and storage, logging/redaction, document handling, integrity and session controls. Week 1 [09-security-approach.md](../09-security-approach.md) still applies; this document lists what changes for ePHI.

## 1. Transmission security (164.312(e))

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

## 2. Encryption at rest & key management (164.312(a)(2)(iv))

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

## 3. Logging & redaction

Week 1 rules plus:
- Healthcare redaction paths: `*.legalName`, `*.mrn`, `*.insuranceMemberId`, `*.emergencyContact`, `*.clinical`, `*.reasonForVisit`, `*.symptoms`, `*.medications`, `*.allergies`, `*.history`, `*.body`, `*.summary`, `*.searchQuery`.
- Log patient references by **internal UUID only**, never MRN or name.
- Error trackers and APM: request bodies, query strings, cookies and headers disabled; breadcrumbs off on PHI pages.
- No analytics, session replay or third-party scripts on any authenticated page.
- Canary test extends to healthcare canaries (`PHI-CANARY-NAME`, `PHI-CANARY-MED-7731`, `MRN-CANARY-000001`).

## 4. Secure document handling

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

## 5. Data integrity (164.312(c))

| Control | Purpose |
|---|---|
| **Immutable intake versions** — after SUBMITTED a form never changes; amendments create a new version that `supersedes` the old one; both kept | No silent modification of clinical history |
| **Clinical notes are append-only** — corrections are amendment notes referencing the original | Same |
| **Content hashes** (`contentHash` on intake versions, SHA-256 on documents) | Detect alteration |
| **Optimistic locking** (`version` column) on patient and appointment updates; stale write → 409 | Prevent lost updates between front desk users |
| **Hash-chained audit log** — each event stores `prevHash` and `hash = SHA-256(prevHash ‖ canonical(event))`; `npm run audit:verify` validates the chain | Detect tampering with the audit trail |
| **DB constraints** — FKs, enums, check constraints, unique MRN | Structural integrity |
| **Least privilege** — `sf_app` cannot UPDATE/DELETE audit, disclosures, intake versions after submit (trigger) | Enforce at the database too |

## 6. Session & workstation controls

- Staff idle logoff 15 min, patient 30 min, absolute 8 h; server-side enforcement; UI warning at 13/28 minutes.
- Privacy screen: staff pages blur PHI after 2 minutes idle until mouse/keyboard input.
- `Cache-Control: no-store` on every page and API response containing PHI; logout clears client state; back button after logout shows nothing.
- Printing/exporting of charts is out of scope in Week 2 (no print views); any future export is audited.

## 7. Configuration additions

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
