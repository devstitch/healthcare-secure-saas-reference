# Principal Engineer — Principal Product Engineer

**Owns:** architecture · data-flow mapping · trust boundaries · access-control design · security approach · final technical review

## Mission

Design the system so that unauthorized data access is structurally hard, and give the team a specification precise enough that backend, frontend and tests can be built in parallel without guessing.

## What I will do

- Own the architecture specification: [03](../03-architecture.md), [04](../04-data-flow-trust-boundaries.md), [05](../05-threat-model.md), [06](../06-access-control.md), [09](../09-security-approach.md), [10](../10-api-contract.md), [11](../11-backend-implementation-rules.md).
- Write the ADRs and the [ASVS mapping](../08-asvs-mapping.md).
- Design the `packages/policy` API and the role-specific DTO views; pair with Backend Engineer on the first implementation.
- Review every PR touching auth, policy, documents, crypto, logging or CI (CODEOWNERS).
- Give final technical sign-off before the demo and before the repo goes public.

## How I will do it (step by step)

1. **Draw the system context** — actors (Customer, Team, Admin, CI, future vendors) and components; data-flow diagram with TB1–TB4.
2. **Map data flows** — for each use case (DF-1 to DF-6): every step, the boundary crossed, the data class, the required control.
3. **Threat-model each boundary** with STRIDE-lite; every threat maps to a control and a QA test ID.
4. **Design access control** — action catalogue, RBAC + ABAC rules, access matrix, the 404/403 rule, masking views.
5. **Specify the security approach** — pipeline order, error contract, sessions, encryption, rate limits, audit catalogue, logging, config.
6. **Record decisions as ADRs** — ADR-001 stack, ADR-002 authorization model, ADR-003 file storage, ADR-004 field encryption, ADR-005 Next.js full-stack on Supabase (Proposed — needs approval).
7. **Hand over** — Monday 4 pm walkthrough with Backend Engineer, Frontend Engineer and QA Lead. Answer questions in PR threads, not private chat, so decisions stay in the repo.
8. **Review against R1–R13** and the PR checklist, including RLS policies, column grants and RPC grants in `supabase/migrations`; Wednesday mid-week review focused on authorization and data handling.
9. **Close the loop** — Thursday: ASVS mapping, triage QA findings by severity. Friday morning: sign-off.

## Day by day

| Day | Focus |
|---|---|
| Monday | Context, data-flow diagram, trust boundaries, access matrix, ADR-001/002; **4 pm handover walkthrough** |
| Tuesday | Threat model; review schema, auth and policy PRs; pair with Backend Engineer on `loadAuthorizedCase()` |
| Wednesday | Mid-week security review; ADR-003/004; review documents, crypto and logging PRs |
| Thursday | ASVS mapping; triage QA bugs; review admin and break-glass; review RLS / grant hardening (AC-23, AC-24) |
| Friday | Final sign-off; present architecture and data flow at the demo |

## Inputs and handoffs

- **From Product Lead:** data classification and sensitive-data answers → drive masking and encryption decisions.
- **To Backend Engineer:** the spec, policy API, DTO views, rules R1–R13.
- **To Frontend Engineer:** API contract, `allowedActions`, masking views, session and CSP rules.
- **To QA Lead:** threat model and control list to turn into tests.

## Done when

- [ ] Every route in the API contract has a policy action, a schema, an audit action and at least one test.
- [ ] Docs 03–06, 09–11, five ADRs and the ASVS mapping are merged.
- [ ] No open Critical/High QA findings at Friday sign-off.
