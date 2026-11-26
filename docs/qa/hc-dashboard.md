# HC dashboard (Week 2)

Generated for J30 self-check. Update after CI runs.

| HC ID | Area | Automated? | Notes |
|---|---|---|---|
| HC-01 | Care-team clinical isolation | Yes | `tests/security/healthcare`, J26 |
| HC-02 | Immediate care-team removal | Yes | J22 |
| HC-03 | Cross-patient isolation | Yes | J21/J23 |
| HC-04 | Patient document scope | Yes | J25 |
| HC-05 | Front-desk minimum necessary | Yes | J24/J25 |
| HC-06 | Category upload gate | Yes | J25 |
| HC-07 | Admin/PO no clinical | Yes | J19/J26 |
| HC-08 | Emergency request rules | Yes | J27 |
| HC-09 | Emergency expiry | Partial | J27 timers |
| HC-10 | MFA required | Yes | J18 |
| HC-11 | Step-up | Yes | J18/J22 |
| HC-12 | PHI list audit | Yes | J20/J23 |
| HC-13 | Audit chain tamper | Yes | J20 |
| HC-14 | Leakage sweep | Partial | canary tests + minimise |
| HC-15 | Intake immutability | Yes | J24 |
| HC-16 | Optimistic locking | Yes | J21/J23 |
| HC-17 | Vendor BAA gate | Yes | J28 |
| HC-18 | Minimisation | Yes | J28/HC suite |
| HC-19 | Prompt injection handling | Partial | summary scrub |
| HC-20 | TLS boot checks | Yes | J17 |
| HC-21 | Keyring | Yes | J17 |
| HC-22 | Retention | Yes | J29 |
| HC-23 | Cache-Control no-store | Yes | withApi/json |
| HC-24 | Idle timeouts | Yes (API) | UI banner → Hassan |
| HC-25 | No PHI in URLs/titles | Partial | schemas; titles → Hassan |
| HC-26 | Access report | Yes | J27 |
| HC-27 | View vs download audit | Yes | J25 |
| HC-28 | Document integrity | Yes | document-integrity job |
| HC-29 | Search strength | Yes | J21 |
| HC-30 | Vendor call static check | Yes | check-vendor-calls |

UI-only follow-ups for Hassan: HC-24 banner, HC-25 document titles.
