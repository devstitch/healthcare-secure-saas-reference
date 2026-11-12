# 05 — Threat Model (STRIDE-lite)

**Author:** Principal Engineer · **Reviewed with:** QA Lead

Method: for each trust boundary in [04](04-data-flow-trust-boundaries.md), ask the six STRIDE questions. Every threat must map to a **control** and a **test**. A threat with no test is an open risk.

| Threat | Example in SecureFlow | Control | Test |
|---|---|---|---|
| **S**poofing | Stolen or guessed session; credential stuffing; forged role via `user_metadata` | Supabase Auth sessions (15 min access JWT, rotating refresh token), HttpOnly cookies, `getUser()` per request, role from `profiles` only, login rate limits (app + Auth), generic errors | AC-15, AC-16, AC-21 |
| **T**ampering | Customer edits `status`, `ownerId` or `role` in a request | Strict schemas, owner from session, server-side state machine | AC-05, AC-06 |
| **R**epudiation | Team member denies viewing a national ID | Append-only audit with actor, reason, time; no Postgres role (incl. `service_role`) can update/delete audit; trigger rejects it | AC-09, AC-22 |
| **I**nformation disclosure | IDOR on cases/documents; PII in logs; leaked or reused download URLs; stack traces; secret key in the client bundle; direct Supabase REST reads | Policy on every request, 404 for invisible resources, RLS + column grants, redaction, 60 s signed URLs, error contract, `server-only` + bundle check | AC-01–04, AC-10, AC-13, AC-14, AC-17, AC-23 |
| **D**enial of service | Huge uploads, unbounded list queries | Body limits, page size ≤ 50, rate limits | AC-11 |
| **E**levation of privilege | Team member self-assigns; admin changes own role; customer approves own case | Role checks on admin routes, self-role change blocked, transition table | AC-06, AC-07, AC-09 |

## Boundary-specific threats

| Boundary | Additional threat | Control |
|---|---|---|
| TB1→TB2 | Stored XSS via `reason` or notes | Output as text, strict CSP (AC-18) |
| TB1→TB2 | CSRF on state-changing routes | SameSite=Lax + Origin check |
| TB1→TB2 | Implicit endpoint (Server Action) or route handler that skips the pipeline | Server Actions banned; every handler built with `defineRoute()`; route-inventory test (AC-24) |
| TB1→TB2 | Authorization done only in `proxy.ts` and bypassed (e.g. CVE-2025-29927) | proxy never authorizes; each handler authenticates (R13, AC-24) |
| TB1→TB3 | Customer copies own access token and calls Supabase REST / Storage / Auth directly | RLS on every table, no sensitive-column grants, no write grants, write RPCs `service_role` only, no storage policies, Auth rate limits (AC-23) |
| TB2→TB3 (database) | Secret (service-role) key misuse bypasses RLS | Key server-only; import allowlist; reviewed by CODEOWNERS; rotation checklist |
| TB2→TB3 (storage) | Malicious file disguised as PDF | Magic-byte check, attachment disposition, scanner port (AC-11) |
| TB2→TB3 (storage) | Path traversal via filename | Random keys, sanitised names (AC-12) |
| CI | Malicious dependency / leaked secret | Dependency scan, gitleaks, pinned actions (AC-19, AC-20) |

## Accepted risks (Week 1)

| Risk | Why accepted | Revisit |
|---|---|---|
| No MFA | Out of scope for Week 1 | Week 2 |
| Malware scanning is a stub | Interface exists; real scanner later | Week 2 |
| Single tenant | Multi-tenancy is a Week 3 topic | Week 3 |
| In-memory rate limits (single server instance) | Week 1 runs one `next start`; Supabase Auth limits add a second layer for login | Before any multi-instance deploy |
| Password hashing is bcrypt (Supabase Auth), not Argon2id | Managed and maintained by Supabase; 72-byte limit enforced in schema | Week 2 (identity hardening) |
