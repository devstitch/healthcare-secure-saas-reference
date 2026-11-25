# 11 — Implementation Rules (Non-negotiables)

**Applies to:** every pull request

These rules summarise the architecture for day-to-day coding in the Next.js app. Every PR is reviewed against them. A PR that breaks one is not merged until it is fixed or an ADR is approved.

| Rule | Requirement |
|---|---|
| **R1** | Every Route Handler is wrapped in `withApi()` and authenticated unless on the public allowlist: `/api/auth/register`, `/api/auth/login`, `/api/health`. Every protected page calls `getSessionUser()`. |
| **R2** | Every input (params, query, body) is parsed by a strict schema from `src/shared/schemas` before use. |
| **R3** | Authorization only through `src/server/policy`: `loadAuthorizedCase()` for single resources, scoped repository queries for lists. No role checks in route handlers, pages or components. |
| **R4** | Owner, actor and role always come from the server session, never from the request. |
| **R5** | Unreadable resources → 404; readable-but-forbidden actions → 403; both write `ACCESS_DENIED`. |
| **R6** | Every state change and its audit event are written in one DB transaction; sensitive reads (reveal, download URL) fail closed if audit fails. |
| **R7** | Responses and Server Component data are built from role-specific DTOs; never return or pass a Prisma model. |
| **R8** | Never log bodies, tokens, cookies, PII or sensitive values; use only the logger's allowlisted fields. |
| **R9** | Secrets only through `src/server/config/env.ts`. No secret literals in code, tests or fixtures; no non-`NEXT_PUBLIC_` env in client code. |
| **R10** | Files: magic-byte check, random keys, private bucket, signed URLs ≤ 60 s, never serve user files from the app origin. |
| **R11** | No endpoint without: a row in [10 §1](10-api-contract.md) or [healthcare/13 §1](healthcare/13-api-data-model.md), a policy rule, a schema, an audit decision and at least one attack test. Endpoints in [10 §2](10-api-contract.md) are retired and must not exist. |
| **R12** | No new data field without a classification entry in [01](01-data-classification.md) and a masking decision in [06](06-access-control.md). |
| **R13** | Every file in `src/server/` imports `server-only`. Client Components never import from `src/server/`. |
| **R14** | Pages and components never import Prisma or `src/server/repos`; Server Components read only via `src/server/queries`. |
| **R15** | Mutations only through Route Handlers (no Server Actions in Week 1). Route Handlers that use DB, crypto or logging declare `runtime = "nodejs"`. |

## PR review checklist

- [ ] Which trust boundary does this change touch (browser→server, Server→Client Component props, server→DB, server→storage, vendor, CI), and is the control present?
- [ ] Is the route listed in docs/10 §1 or docs/healthcare/13 §1 with the right policy action (and not in the retired list)?
- [ ] Can a different customer or an unassigned team member reach this data by changing an ID?
- [ ] Are new fields classified, masked in the right views, excluded from logs, and absent from Client Component props where not needed?
- [ ] Are audit events written with the correct action name, in the same transaction?
- [ ] Are errors mapped to the error contract without leaking internals?
- [ ] Is there a test that fails if the control is removed?

## Anti-patterns to reject in review

```ts
// ✘ trusting the client
await prisma.case.create({ data: { ...body } });                    // mass assignment
await prisma.case.findUnique({ where: { id: params.id } });         // no authz → IDOR
if (body.role === "ADMIN") { … }                                    // role from client

// ✘ leaking across the Server → Client boundary
const c = await prisma.case.findUnique(…);                          // Prisma in a page (R14)
return <CaseForm initial={c} />;                                    // full row incl. nationalIdEnc sent to browser

// ✘ leaking in logs / responses
logger.info({ body }, "case created");                              // PII in logs
return Response.json({ error: err.stack }, { status: 500 });        // internals in response

// ✔ correct Route Handler shape
export const runtime = "nodejs";
export const POST = withApi({ auth: true, body: CreateCase, rateLimit: "default" },
  async ({ user, body }) => {
    const c = await caseService.create(user, body);                 // ownerId = user.id inside
    return json(201, toCustomerView(c));
  });

// ✔ correct Server Component shape
export default async function CasePage({ params }) {
  const user = await getSessionUser();                              // redirects if none
  const view = await getCaseForViewer(user, params.id);             // queries/* → policy + DTO
  return <CaseDetail view={view} />;
}
```
