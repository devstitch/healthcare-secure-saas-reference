# 11 — Backend Implementation Rules (Non-negotiables)

**Author:** Principal Engineer · **Applies to:** every backend PR

These rules summarise the architecture for day-to-day coding. Principal Engineer reviews every backend PR against them. A PR that breaks one is not merged until it is fixed or an ADR is approved.

| Rule | Requirement |
|---|---|
| **R1** | Every route is authenticated unless on the public allowlist: `/auth/register`, `/auth/login`, `/health`. |
| **R2** | Every input (params, query, body) is parsed by a strict schema from `packages/schemas` before use. |
| **R3** | Authorization only through `packages/policy`: `loadAuthorizedCase()` for single resources, scoped repository queries for lists. No inline role checks in controllers. |
| **R4** | Owner, actor and role always come from `req.user`, never from the request. |
| **R5** | Unreadable resources → 404; readable-but-forbidden actions → 403; both write `ACCESS_DENIED`. |
| **R6** | Every state change and its audit event are written in one DB transaction; sensitive reads (reveal, download URL) fail closed if audit fails. |
| **R7** | Responses are built from role-specific DTOs; never return a Prisma model directly. |
| **R8** | Never log bodies, tokens, cookies, PII or sensitive values; use only the logger's allowlisted fields. |
| **R9** | Secrets only through `config` (validated env). No secret literals in code, tests or fixtures; tests generate values. |
| **R10** | Files: magic-byte check, random keys, private bucket, signed URLs ≤ 60 s, never stream user files from the app origin. |
| **R11** | No new endpoint without: a row in [10](10-api-contract.md), a policy rule, a schema and at least one attack test from QA. |
| **R12** | No new data field without a classification entry (Product Lead) and a masking decision (Principal Engineer). |

## Principal Engineer's PR review checklist

- [ ] Which trust boundary does this change touch, and is the boundary control present?
- [ ] Is the route listed in the API contract with the right policy action?
- [ ] Can a different customer or an unassigned team member reach this data by changing an ID?
- [ ] Are new fields classified, masked in the right views and excluded from logs?
- [ ] Are audit events written with the correct action name, in the same transaction?
- [ ] Are errors mapped to the error contract without leaking internals?
- [ ] Is there a test that fails if the control is removed?

## Anti-patterns to reject in review

```ts
// ✘ trusting the client
await prisma.case.create({ data: { ...req.body } });               // mass assignment
await prisma.case.findUnique({ where: { id: req.params.id } });    // no authz → IDOR
if (req.body.role === "ADMIN") { … }                               // role from client

// ✘ leaking
logger.info({ body: req.body }, "case created");                   // PII in logs
res.status(500).json({ error: err.stack });                        // internals in response
return res.json(caseRow);                                          // raw row incl. nationalIdEnc

// ✔ correct shape
const input = CreateCase.parse(req.body);
const c = await caseService.create(req.user, input);               // ownerId = req.user.id inside
return res.status(201).json(toCustomerView(c));
```
