# Week 1 Plan — Secure Engineering Foundation

## Objective

Build **SecureFlow**, a small SaaS-style intake system with three roles (Customer, Team Member, Admin), and demonstrate on Friday that it is secure against unauthorized data access and follows the Week 1 concepts.

> **Guiding principle:** feature depth is not the goal — provable security is. If a control has no attack test that fails when the control is removed, it is not done.

## Week 1 topics → where they live

| # | Topic | Doc |
|---|---|---|
| 1 | Data classification | [01](../01-data-classification.md) |
| 2 | Data-flow mapping and trust boundaries | [04](../04-data-flow-trust-boundaries.md) |
| 3 | Authentication vs authorization | [06 §1](../06-access-control.md) |
| 4 | RBAC / ABAC and least privilege | [06](../06-access-control.md) |
| 5 | Server-side authorization and resource ownership | [06 §5](../06-access-control.md), [11](../11-backend-implementation-rules.md) |
| 6 | Secure API design and input validation | [10](../10-api-contract.md), [09 §1](../09-security-approach.md) |
| 7 | Secrets management and environment separation | [09 §8](../09-security-approach.md), [03 §7](../03-architecture.md) |
| 8 | Sensitive-data logging, redaction, audit trails | [09 §6–7](../09-security-approach.md) |
| 9 | Secure file upload/download | [09 §5](../09-security-approach.md) |
| 10 | Production vs development data access | [09 §10](../09-security-approach.md) |
| 11 | Secure SDLC: PR review, scanning, SAST, CI | [12](../12-secure-sdlc-ci.md) |
| 12 | OWASP ASVS / principles | [08](../08-asvs-mapping.md) |

## Day-by-day plan (whole team)

### Monday — Foundations & design
| Who | Tasks |
|---|---|
| Product Lead | Product context; classification workshop; sensitive-data questions; responsibility matrix v1 |
| Principal Engineer | Architecture & data-flow diagram; trust boundaries; access matrix; ADR-001, ADR-002; **4 pm handover** |
| Backend Engineer | Monorepo scaffold (Next.js `apps/web`), Supabase CLI stack, SQL migrations v1 with RLS and grants, env schema, CI with gitleaks |
| Frontend Engineer | Frontend scaffold, layout, login/register, API client with cookie sessions |
| QA Lead | Acceptance criteria v1; attack-test plan; fixture design |

### Tuesday — Auth & isolation
| Who | Tasks |
|---|---|
| Principal Engineer | Threat model; review schema/auth/policy PRs; pair on `loadAuthorizedCase()` |
| Backend Engineer | `defineRoute()` pipeline; Supabase Auth (server-side, HttpOnly cookies, rate limit); policy module + unit tests; case CRUD with scoped queries; schemas |
| Frontend Engineer | Customer dashboard and case form; `/api/me` route guards |
| QA Lead | IDOR and mass-assignment tests first (red → green); direct-Supabase attacks (AC-23) |
| Product Lead | Finalise classification; review masking rules |

### Wednesday — Documents, masking, audit
| Who | Tasks |
|---|---|
| Backend Engineer | Upload (type/size/magic bytes), private Supabase Storage bucket, signed URLs; nationalId encryption + reveal; audit RPCs; log redaction |
| Frontend Engineer | Upload/download UX; masked fields and reveal dialog; Team assigned-cases view |
| QA Lead | Upload abuse, signed-URL expiry, log/error leakage tests; exploratory session |
| Principal Engineer | Mid-week security review; ADR-003, ADR-004 |
| Product Lead | Regulation notes; review logging decisions |

### Thursday — Status, admin, hardening
| Who | Tasks |
|---|---|
| Backend Engineer | State machine; admin assign/users/audit API; break-glass; CodeQL/Semgrep, dependency, Trivy, `supabase db lint` and boundary-check jobs |
| Frontend Engineer | Admin console; CSP; bundle-leak check |
| QA Lead | Full attack pass; file bugs with severity |
| Principal Engineer | ASVS mapping; triage; final technical review |
| Product Lead | README, demo narrative, public-release checklist |

### Friday — Fix, verify, demo
| Who | Tasks |
|---|---|
| All | Morning: fix findings; full CI + attack suite; tag `v0.1.0` |
| All | Afternoon: demo and retro; agree Week 2 backlog |

## Friday demo script (45 min)

| Time | Segment | Presenter |
|---|---|---|
| 5 min | Why this project; context; classification; responsibility boundaries | Product Lead |
| 10 min | Architecture, data-flow diagram, trust boundaries, policy module, key ADRs | Principal Engineer |
| 10 min | Live walkthrough Customer → Team → Admin: masking, reveal, break-glass, audit log | Frontend Engineer & Backend Engineer |
| 10 min | Live "break it": IDOR, mass assignment, status abuse, file abuse, log search; CI attack suite green | QA Lead |
| 5 min | CI: secret scan blocking a planted key; SAST and dependency results | Backend Engineer |
| 5 min | Lessons learned, open risks, Week 2 plan | All |

## Definition of Done

- [ ] AC-01..AC-24 pass as automated tests in CI.
- [ ] Every route goes through authentication, schema validation and the policy module (`defineRoute()`); every table has RLS.
- [ ] Every field in the data model is in the classification register.
- [ ] No PII or secrets in application logs (AC-13 green).
- [ ] CI runs secret scanning, SAST, dependency scan, container scan, tests and the attack suite on every PR.
- [ ] Docs complete: 00–12, ≥ 5 ADRs, checklists, five sets of learning notes.
- [ ] A new developer can clone and run with one command using only the README.
- [ ] Public-release checklist signed off by Principal Engineer and Product Lead.

## Roadmap: Weeks 2–4

| Week | Theme | Additions |
|---|---|---|
| 2 | Identity hardening & AI safety | MFA (TOTP), password reset, real malware scanning (ClamAV), "AI case summary" sending redacted data to an LLM vendor — prompt injection via documents, PII minimisation, vendor boundary |
| 3 | Multi-tenancy & infrastructure | Tenant isolation + tests (tenant-aware RLS), shared rate-limit store, IaC with secure defaults, KMS-managed keys, backups and retention jobs |
| 4 | Mobile, operations & reuse | Mobile client on the same API, monitoring/alerting on audit events, incident runbook, ASVS Level 2 gap review, extract the reusable DevStitch checklist pack |

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Scope creep into features instead of controls | Freeze features Monday; new feature needs a security reason |
| Authz checks scattered and inconsistent | Single policy module; CODEOWNERS; review checklist |
| Attack tests written last and skipped | QA writes them Tue–Wed; CI gates merge |
| Secrets or real data leak into a public repo | Push protection from day 1; history scan before publishing; synthetic data only |
| Time lost on infrastructure | Supabase CLI local stack only in Week 1; no hosted project needed |
| Next.js full-stack blurs the server/client boundary | `server-only`, no Server Actions, `defineRoute()`, route-inventory and bundle checks (ADR-005) |
| Users call Supabase APIs directly with their own token | RLS + column grants + `service_role`-only write RPCs; AC-23 attack tests |
| Learning stays in people's heads | Learning notes and ADRs are part of Definition of Done |
