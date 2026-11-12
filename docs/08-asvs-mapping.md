# 08 — OWASP ASVS Mapping (Level 1 starter)

**Owner:** Principal Engineer · **Updated:** Thursday of Week 1

Map each area to the **current ASVS release** by requirement ID (add the IDs in the first column as you go). This table starts from areas, so it stays valid regardless of chapter renumbering between ASVS versions.

| ASVS area | Requirement IDs | SecureFlow control | Evidence |
|---|---|---|---|
| Architecture, design & threat modelling | | Trust boundaries, data flows, threat model | docs/03, 04, 05 |
| Authentication | | Supabase Auth (managed bcrypt, sign-up via server only), rate limits (app + Auth), generic errors, no enumeration | `src/server/auth/`, AC-16 |
| Session management | | Supabase sessions in HttpOnly/Secure/SameSite cookies, `getUser()` per request, 15 min access token, idle + absolute timeout, revocation on logout/role change/deactivation | AC-15, AC-21 |
| Authorization / access control | | Central policy, scoped queries, RLS + column grants, 404 on deny, no mass assignment, deny by default | AC-01 – AC-09, AC-23 |
| Validation, sanitisation & encoding | | Strict Zod schemas, output DTOs, CSP | AC-05, AC-14, AC-18 |
| Data protection & cryptography | | Classification, AES-256-GCM field encryption, masking, reveal audit | docs/01, AC-22 |
| Files & resources | | Size/type/magic-byte checks, private bucket, signed URLs, random keys | AC-10 – AC-12 |
| Error handling, logging & audit | | Error contract, redaction, append-only audit | AC-13, AC-14 |
| Configuration & secrets | | Validated env, no secrets in repo or bundle, `server-only` boundary, no Server Actions, CI scanning | AC-17, AC-19, AC-20, AC-24 |
| Secure build & dependencies | | SAST, dependency & container scanning, pinned actions | docs/12 |

## OWASP principles we applied

| Principle | How |
|---|---|
| Least privilege | Role matrix; `authenticated` limited to SELECT on non-sensitive columns; write RPCs `service_role` only; service-role key server-only; no storage policies for users; read-only CI token |
| Deny by default | Policy `default: false`; authenticated-by-default routes; default Supabase grants revoked |
| Defence in depth | Policy + scoped queries + required RLS and column grants; UUIDs + authz |
| Fail securely | Reveal fails closed if audit fails; generic errors |
| Complete mediation | Authorization on every request, from DB-loaded resources |
| Separation of duties | Team reviews, Admin assigns/closes, nobody edits audit |
| Keep security simple | One policy function, one pipeline order |
