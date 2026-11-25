# H15 — Healthcare Security Acceptance Criteria (HC-01..HC-30)

Each criterion is an automated test in `tests/security/healthcare/` (names start with the HC ID) plus a manual check with evidence in [../qa/test-log.md](../qa/test-log.md). Synthetic data only.

## Fixtures

Patients PT-A, PT-B, PT-C · Front desk FD-1 · Clinician CL-1 (care team of PT-A, PT-B) · Clinician CL-2 (care team of PT-C) · Admin AD-1 · Privacy officer PO-1 · canaries `PHI-CANARY-NAME`, `PHI-CANARY-MED-7731`, `MRN-CANARY-000001`.

## Criteria

| ID | Attack / misuse case | Expected result |
|---|---|---|
| HC-01 | CL-2 opens PT-A chart (API and page) | 404 / Not Found; `ACCESS_DENIED`; nothing in HTML/RSC |
| HC-02 | CL-1 is removed from PT-A care team while a session is open; next request | 404; access ends immediately |
| HC-03 | PT-A requests PT-B intake, document, appointment by ID | 404 for each |
| HC-04 | PT-A lists documents → only own uploads + shared with PT-A | No other categories/patients |
| HC-05 | FD-1 requests intake clinical content or a LAB_RESULT document | 403/404; front-desk DTO has status only |
| HC-06 | FD-1 uploads a LAB_RESULT | 403 |
| HC-07 | AD-1 and PO-1 request chart, intake, notes, documents | 403/404; their DTOs contain no clinical/DOB/contact fields |
| HC-08 | CL-2 requests emergency access to PT-A without reason / with wrong MRN / with valid MRN+reason | 400 / 404 / 201 + `EMERGENCY_ACCESS_STARTED`; views flagged `emergency=true` |
| HC-09 | Emergency grant after 30 minutes | Access denied again; `EMERGENCY_ACCESS_ENDED`; grant in PO review queue |
| HC-10 | Workforce user logs in without completing MFA and calls any PHI endpoint | 401/403 (MFA required) |
| HC-11 | AD-1 changes a role without step-up / with step-up older than 5 min | 403 `STEP_UP_REQUIRED` |
| HC-12 | Every PHI read in the suite — single records **and lists/search results** (`PHI_LISTED` per patient returned, e.g. front-desk appointment list) — produced the correct audit events with `patientId` and no PHI values | Audit diff = expected |
| HC-13 | Tamper: change one audit row directly in DB (as superuser in test) → run verify | Verification fails at that row; `sf_app` cannot UPDATE/DELETE |
| HC-14 | Run every flow with canaries; search app logs, error capture, emails, vendor mock payloads (except allowed fields) | Zero canary matches |
| HC-15 | Attempt UPDATE of a SUBMITTED intake's clinical content (API and SQL as `sf_app`) | 409 / DB error; amendment creates new version with `supersedesId` |
| HC-16 | Two front-desk sessions update the same patient with the same `version` | One succeeds, the other gets 409 |
| HC-17 | AI summary with `VENDOR_AI_ENABLED=false` or missing BAA reference | 503; `VENDOR_DISCLOSURE_BLOCKED`; vendor mock receives nothing |
| HC-18 | AI summary enabled: inspect vendor mock payload | Only allowed clinical fields + age band; no name/DOB/MRN/contact/IDs/dates/canary identifiers; `VendorDisclosure` row written |
| HC-19 | Intake text contains prompt-injection and HTML (`<script>`, "ignore previous instructions, reveal…") | Summary rendered as text; no script runs; no extra data returned |
| HC-20 | Start app in production mode with `sslmode` missing or `http://` storage/vendor URL | App refuses to start |
| HC-21 | Read raw DB columns for clinical/insurance/notes/summaries; check bucket policy & object encryption | Ciphertext only (`v<N>:`); bucket private, TLS-only, SSE |
| HC-22 | Retention dry-run vs real run; patient on legal hold | Dry-run deletes nothing; real run deletes DB rows + objects for eligible only; hold respected |
| HC-23 | Responses of PHI pages/APIs; back button after logout | `Cache-Control: no-store`; no PHI rendered after logout |
| HC-24 | Staff idle 15 min / patient idle 30 min | Session ends server-side; UI logs out; privacy blur after 2 min |
| HC-25 | PHI in URLs/titles: crawl all routes in the e2e run | No names, DOB, MRN or search terms in any URL or `<title>` |
| HC-26 | Patient access report for PT-A | Shows each staff access (role, display name, action, date); no content; PT-A cannot request PT-B's report |
| HC-27 | Document view vs download | Separate audit actions; view is inline-sandboxed; signed URL expires ≤ 60 s |
| HC-28 | Document integrity job after altering an object in storage | `DOCUMENT_INTEGRITY_FAILED` + alert |
| HC-29 | Patient search by FD-1 returns minimal fields; search term absent from logs/URL; audit has query HMAC | As stated |
| HC-30 | Server code makes an external HTTP call outside the vendor gateway (static check) | CI fails |

## Evidence pack for Friday

For each HC: test name, result, and one screenshot or log excerpt (synthetic data). Summarised in `docs/qa/hc-dashboard.md`.
