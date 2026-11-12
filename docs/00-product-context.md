# 00 — Product Context

**Owner:** Product Lead · **Reviewer:** Principal Engineer · **Status:** Draft for Week 1

## What we are building

**SecureFlow** is a client onboarding and document intake portal.

1. A **Customer** registers, fills in personal details (name, date of birth, phone, address, national ID / account number) and uploads supporting documents (ID scan, bank statement or medical report).
2. An **Admin** assigns the case to a **Team Member**.
3. The Team Member reviews the case, may request more information, and approves or rejects it.
4. The Admin closes the case. Every security-relevant action is recorded in an audit log.

## Why this domain

The same workflow appears in most products DevStitch builds:

| Industry | Equivalent workflow | Typical sensitive data |
|---|---|---|
| Healthcare | Patient intake | Medical reports, insurance IDs |
| FinTech | KYC / customer onboarding | National ID, bank statements |
| B2B SaaS | Client onboarding | Contracts, contact PII, company documents |

Getting this one workflow right teaches the patterns we will reuse in client work.

## Objective of Week 1

**Not feature depth — provable security.** At the Friday demo we must be able to:

- explain the security architecture,
- show how sensitive data flows through the system,
- demonstrate role and data isolation,
- show QA trying (and failing) to break those controls.

## Users and what they care about

| User | Goal | What would hurt them |
|---|---|---|
| Customer | Get onboarded quickly | Their ID or documents seen by another customer or leaked |
| Team Member | Review assigned cases efficiently | Being blamed for access they did not make (needs audit) |
| Admin | Keep operations running, control access | Silent misuse of privileged access |
| DevStitch / client | Ship a trustworthy product | Breach, regulatory penalty, loss of trust |

## In scope (Week 1)

Authentication · private customer records · RBAC + ABAC · private document upload/download · status management · masking & reveal · audit logging · safe application logging · API validation · secrets handling · CI security checks.

## Out of scope (Week 1)

Payments · real email delivery (stubbed outbox) · MFA / SSO · mobile app · AI features · real malware scanning (pluggable stub) · multi-tenancy.

## Hard rule

No real client names, real people's data or real documents in this repository — ever. Seed data is generated with Faker using obviously fake ID formats.

## Open questions for this doc (Product Lead)

- [ ] Which industry variant do we use in the demo narrative (Healthcare, FinTech or neutral)?
- [ ] What is the retention period after a case is closed?
- [ ] Do customers need to download their own submitted documents?
