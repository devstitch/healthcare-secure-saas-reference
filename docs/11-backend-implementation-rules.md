# 11 — Backend Implementation Rules (Non-negotiables)

**Author:** Principal Engineer · **Applies to:** every PR touching `apps/web/src/app/api`, `apps/web/src/server`, `apps/web/src/proxy.ts`, `supabase/`, `packages/*`

These rules summarise the architecture for day-to-day coding. Principal Engineer reviews every backend PR against them. A PR that breaks one is not merged until it is fixed or an ADR is approved. Stack: [ADR-005](adr/ADR-005-nextjs-fullstack-supabase.md) (Next.js route handlers on Supabase).

| Rule | Requirement |
|---|---|
| **R1** | Every route handler is built with `defineRoute()` and is authenticated unless on the public allowlist: `/api/auth/register`, `/api/auth/login`, `/api/health`. |
| **R2** | Every input (params, query, body) is parsed by a strict schema from `packages/schemas` before use. |
| **R3** | Authorization only through `packages/policy`: `loadAuthorizedCase()` for single resources, scoped repository queries for lists. No inline role checks in route handlers. RLS is a second layer, never the only one. |
| **R4** | Owner, actor and role always come from the `user` provided by `defineRoute()` (verified by `getUser()` + `profiles`), never from the request, never from `user_metadata` or JWT claims. |
| **R5** | Unreadable resources → 404; readable-but-forbidden actions → 403; both write `ACCESS_DENIED`. |
| **R6** | Every state change and its audit event are written by **one Postgres RPC** (one transaction); sensitive reads (reveal, download URL) fail closed if audit fails. |
| **R7** | Responses are built from role-specific DTOs; never return a Supabase row or query result directly. |
| **R8** | Never log bodies, tokens, cookies, PII or sensitive values; never log Supabase error `message`/`details`/`hint`; use only the logger's allowlisted fields. |
| **R9** | Secrets only through `src/server/config/env.ts`. No secret literals in code, tests or fixtures; tests generate values. The Supabase secret key is read only by `src/server/supabase/service-client.ts`, imported only by repositories, storage and auth-admin modules. |
| **R10** | Files: magic-byte check, random keys, private Supabase Storage bucket with no user policies, signed URLs ≤ 60 s with `download`, never stream user files from the app origin. |
| **R11** | No new endpoint without: a row in [10](10-api-contract.md), a policy rule, a schema and at least one attack test from QA. |
| **R12** | No new data field without a classification entry (Product Lead) and a masking decision (Principal Engineer). Every new table: RLS enabled, explicit column grants, write RPCs `service_role`-only. |
| **R13** | **Server/client boundary:** every file in `src/server/**` starts with `import "server-only"`; no Server Actions (`"use server"`); no Supabase client in the browser; no `NEXT_PUBLIC_*` secrets; `proxy.ts` never makes authorization decisions. |

## Principal Engineer's PR review checklist

- [ ] Which trust boundary does this change touch, and is the boundary control present?
- [ ] Is the route listed in the API contract, built with `defineRoute()`, with the right policy action?
- [ ] Can a different customer or an unassigned team member reach this data by changing an ID — through our API **or** by calling Supabase directly with their own token?
- [ ] Are new fields classified, masked in the right views, excluded from logs, and excluded from `authenticated` column grants if sensitive?
- [ ] Are audit events written with the correct action name, inside the same RPC?
- [ ] Is the service client used only after `can()` allowed the action?
- [ ] Are errors mapped to the error contract without leaking internals?
- [ ] Is there a test that fails if the control is removed?

## Anti-patterns to reject in review

```ts
// ✘ trusting the client
await service.from("cases").insert({ ...body });                       // mass assignment
await service.from("cases").select("*").eq("id", params.id).single();  // no authz → IDOR (service client bypasses RLS)
if (body.role === "ADMIN") { … }                                        // role from client
const role = user.user_metadata.role;                                   // user-editable → privilege escalation

// ✘ boundary leaks
"use server";                                                           // implicit endpoint outside the contract
createBrowserClient(url, key);                                          // Supabase in the browser
NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=…                                 // secret shipped to every visitor
if (!user) return NextResponse.redirect("/login");  // in proxy.ts as the only check → bypassable

// ✘ leaking
logger.info({ body }, "case created");                                  // PII in logs
logger.error({ err: pgError }, "insert failed");                        // details/hint contain values
return Response.json({ error: err.stack }, { status: 500 });            // internals in response
return Response.json(caseRow);                                          // raw row incl. national_id_enc

// ✔ correct shape
export const POST = defineRoute({ body: CreateCase }, async ({ user, body }) => {
  const c = await caseService.create(user, body);                       // ownerId = user.id inside; RPC writes + audits
  return Response.json(toCustomerView(c), { status: 201 });
});
```
