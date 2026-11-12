# 05 — Threat Model (STRIDE-lite)

Method: for each trust boundary in [04](04-data-flow-trust-boundaries.md), ask the six STRIDE questions. Every threat must map to a **control** and a **test**. A threat with no test is an open risk.

| Threat | Example in SecureFlow | Control | Test |
|---|---|---|---|
| **S**poofing | Stolen or guessed session; credential stuffing | Random 32-byte tokens, HttpOnly cookie, expiry, login rate limits, generic errors | AC-15, AC-16, AC-21 |
| **T**ampering | Customer edits `status`, `ownerId` or `role` in a request | Strict schemas, owner from session, server-side state machine | AC-05, AC-06 |
| **R**epudiation | Team member denies viewing a national ID | Append-only audit with actor, reason, time; DB user cannot update/delete audit | AC-09, AC-22 |
| **I**nformation disclosure | IDOR on cases/documents; PII in logs; leaked or reused download URLs; stack traces | Policy on every request, 404 for invisible resources, redaction, 60 s signed URLs, error contract | AC-01–04, AC-10, AC-13, AC-14, AC-17 |
| **D**enial of service | Huge uploads, unbounded list queries | Body limits, page size ≤ 50, rate limits | AC-11 |
| **E**levation of privilege | Team member self-assigns; admin changes own role; customer approves own case | Role checks on admin routes, self-role change blocked, transition table | AC-06, AC-07, AC-09 |

## Boundary-specific threats

| Boundary | Additional threat | Control |
|---|---|---|
| TB1→TB2 | Stored XSS via `reason` or notes | Output as text, strict CSP (AC-18) |
| TB1→TB2 | CSRF on state-changing routes | SameSite=Lax + Origin check in `withApi()`; no Server Actions in Week 1 |
| TB2→TB1 | Server Component passes a full DB row (incl. `nationalIdEnc`, internal notes) to a Client Component | DTO-only props, `queries/*`, `server-only`, bundle check (AC-17) |
| TB2 | Page or Server Component queries Prisma directly and skips authorization | R14: pages read only via `src/server/queries` (policy + DTO) |
| TB2 | Secret env var referenced in client code and bundled | Server-only config module, no `NEXT_PUBLIC_` secrets, bundle check (AC-17) |
| TB2→TB3 (storage) | Malicious file disguised as PDF | Magic-byte check, attachment disposition, scanner port (AC-11) |
| TB2→TB3 (storage) | Path traversal via filename | Random keys, sanitised names (AC-12) |
| CI | Malicious dependency / leaked secret | Dependency scan, gitleaks, pinned actions (AC-19, AC-20) |

## Accepted risks (Week 1)

| Risk | Why accepted | Revisit |
|---|---|---|
| No MFA | Out of scope for Week 1 | Week 2 |
| Malware scanning is a stub | Interface exists; real scanner later | Week 2 |
| Single tenant | Multi-tenancy is a Week 3 topic | Week 3 |
