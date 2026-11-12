# SecureFlow — DevStitch Secure Engineering Reference

> **A learning reference implementation, not a certified or production-ready system.**
> All data in this repository is synthetic.

SecureFlow is a small SaaS-style **client onboarding and document intake portal**, built by the DevStitch team as the practical outcome of Week 1 of our Secure Engineering program.

A **Customer** submits personal details and sensitive documents, a **Team Member** reviews the cases assigned to them, and an **Admin** manages users, assignment and the audit trail. The same workflow is patient intake in Healthcare, KYC onboarding in FinTech, and client onboarding in B2B SaaS.

**The goal is not feature depth. The goal is provable security:** every security claim this system makes is backed by an automated attack test that runs in CI.

---

## What it demonstrates

| Control | Where | Proven by |
|---|---|---|
| Data classification drives masking, encryption and logging | [docs/01](docs/01-data-classification.md) | AC-13, AC-22 |
| Trust boundaries and data-flow mapping | [docs/04](docs/04-data-flow-trust-boundaries.md) | Threat model |
| Server-side authorization (RBAC + ABAC), resource ownership | [docs/06](docs/06-access-control.md) | AC-01 – AC-09 |
| Strict API validation, no mass assignment | [docs/10](docs/10-api-contract.md) | AC-05, AC-14 |
| Private document upload / signed-URL download | [docs/09](docs/09-security-approach.md) | AC-10 – AC-12 |
| Append-only audit log, redacted application logs | [docs/09](docs/09-security-approach.md) | AC-13, AC-22 |
| Secrets via validated environment config | [docs/09](docs/09-security-approach.md) | AC-17, AC-19 |
| Secure SDLC: secret scan, SAST, dependency & container scan | [docs/12](docs/12-secure-sdlc-ci.md) | AC-19, AC-20 |

Full list of acceptance criteria: [docs/07-security-acceptance-criteria.md](docs/07-security-acceptance-criteria.md)

## Roles

| Role | Can | Cannot |
|---|---|---|
| Customer | Create, edit and submit own cases; upload documents; respond to info requests | See anyone else's data; change status beyond submit/respond |
| Team Member | Work on **assigned** cases; reveal masked fields with a reason (audited) | See unassigned cases; assign; manage users; read audit log |
| Admin | Manage users, assign cases, read audit log, break-glass access (flagged) | Read documents or full PII silently; edit audit events; change own role |

## Quick start

```bash
cp .env.example .env          # local values only — never commit .env
docker compose up --build
# web: http://localhost:3000   api: http://localhost:4000
npm run db:seed               # synthetic users and cases
npm test                      # unit + API tests
npm run test:security         # attack suite AC-01..AC-22
```

Seeded demo accounts are printed by the seed script (local only).

## Repository layout

```
apps/api            Backend API (NestJS/Express, TypeScript)
apps/web            Frontend (Next.js)
packages/policy     Central authorization: can(user, action, resource)
packages/schemas    Shared Zod validation schemas
tests/security      Attack suite (AC-01..AC-22)
docs/               Architecture, security specification, plans, ADRs, checklists, learning notes
```

Start with the docs index: **[docs/README.md](docs/README.md)**

## Team

| Person | Role |
|---|---|
| Saboor | Founder & Head of Delivery |
| Asad | Principal Product Engineer — architecture & final technical review |
| Junaid | Senior Full-Stack Product Engineer — backend & CI |
| Hassan | Frontend Product Engineer / UI/UX |
| Asad-ul-Haq | Product Delivery Manager & QA Lead |

## Security

Found a problem? See [SECURITY.md](SECURITY.md).

## License

MIT
