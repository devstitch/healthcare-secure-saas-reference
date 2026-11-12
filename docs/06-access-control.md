# 06 — Access-Control Design

**Author:** Principal Engineer (design) · **Implemented by:** Backend Engineer (API), Frontend Engineer (UI behaviour) · **Tested by:** QA Lead

SecureFlow combines **RBAC** (what a role may do) with **ABAC** (whether it applies to *this* resource: owner, assignee, status, active break-glass grant). Every route calls one central policy module.

## 1. Authentication vs authorization

| | Authentication (AuthN) | Authorization (AuthZ) |
|---|---|---|
| Question | Who are you? | May you do *this* to *this thing*? |
| When | Login, then on every request via session | On **every** request, after AuthN |
| Input | Credentials, Supabase session cookies | Trusted `user` (from `defineRoute()`) + resource **loaded from the DB** |
| Output | `user` = verified `getUser()` + `profiles` (role, is_active) | Allow, or 404 / 403 |
| Never | Trust a user ID sent by the client | Trust a role, owner or ID sent by the client |

> Hiding a button in the UI is a usability feature, **not** a security control.

## 2. Action catalogue

```
case:list   case:read    case:create   case:update   case:submit
case:transition          case:reveal   case:assign   case:close
document:upload          document:download
user:manage              audit:read    breakglass:start
```

## 3. Access-control matrix

| Action | Customer | Team Member | Admin |
|---|---|---|---|
| List cases | Own only | Assigned only | All (masked view) |
| Read case detail | Own | Assigned | Yes (masked) |
| Create case | ✔ | ✘ | ✘ |
| Edit case fields | Own, in DRAFT / INFO_REQUESTED | ✘ | ✘ |
| Reveal national ID | Own, last-4 only | Assigned + reason (audited) | Break-glass + reason (flagged) |
| Upload document | Own, in DRAFT / INFO_REQUESTED | ✘ | ✘ |
| Download document | Own | Assigned (audited) | Break-glass only |
| Change status | Submit, respond | Review transitions on assigned | Close, reopen |
| Assign case | ✘ | ✘ | ✔ |
| Manage users / roles | ✘ | ✘ | ✔ (not own role) |
| Read audit log | ✘ | ✘ | ✔ |
| Edit / delete audit events | ✘ | ✘ | ✘ — nobody |

## 4. Policy function

```ts
// packages/policy/src/can.ts
export function can(user: User, action: Action, c?: Case, ctx?: Ctx): boolean {
  switch (action) {
    case "case:read":
      return user.role === "ADMIN"
          || (user.role === "CUSTOMER" && c!.ownerId === user.id)
          || (user.role === "TEAM"     && c!.assignedToId === user.id);

    case "case:update":
    case "document:upload":
      return user.role === "CUSTOMER" && c!.ownerId === user.id
          && ["DRAFT", "INFO_REQUESTED"].includes(c!.status);

    case "document:download":
      return (user.role === "CUSTOMER" && c!.ownerId === user.id)
          || (user.role === "TEAM"     && c!.assignedToId === user.id)
          || (user.role === "ADMIN"    && !!ctx?.activeBreakGlass);

    case "case:reveal":
      return (user.role === "TEAM"  && c!.assignedToId === user.id)
          || (user.role === "ADMIN" && !!ctx?.activeBreakGlass);

    case "case:assign": case "case:close":
    case "user:manage": case "audit:read": case "breakglass:start":
      return user.role === "ADMIN";

    // case:transition is decided by the state machine table (docs/10)
    default:
      return false;                       // deny by default
  }
}
```

Every case response includes `allowedActions` computed by this same function, so the frontend never re-implements rules.

## 5. Implementation pattern Backend Engineer must use

```ts
// apps/web/src/server/policy/authorize.ts
import "server-only";

export async function loadAuthorizedCase(user: User, action: Action, caseId: string | null) {
  const c = caseId ? await caseRepo.findVisibleById(caseId) : null;  // user client: RLS → null if invisible
  const ctx = await breakGlassRepo.activeFor(user, caseId);

  if (!c || !can(user, "case:read", c, ctx)) {          // invisible → 404
    await audit.deny(user, action, "case", caseId);
    throw new NotFoundError();
  }
  if (action !== "case:read" && !can(user, action, c, ctx)) { // visible, not allowed → 403
    await audit.deny(user, action, "case", caseId);
    throw new ForbiddenError();
  }
  return { case: c, ctx };
}

// Lists are never "load all, then filter" — the query itself is scoped (and RLS scopes it again):
export function listCasesFor(db: UserClient, user: User, page: Page) {
  const size = Math.min(page.size, 50);
  let q = db.from("cases").select(CASE_LIST_COLUMNS).range(page.offset, page.offset + size - 1);
  if (user.role === "CUSTOMER") q = q.eq("owner_id", user.id);
  if (user.role === "TEAM")     q = q.eq("assigned_to_id", user.id);
  return q;                                              // ADMIN: all, masked view
}

// Every route handler follows the same shape (user comes from defineRoute, never from the request):
export const GET = defineRoute({ params: DocumentParams, rateLimit: "download" },
  async ({ user, params }) => {
    const caseId = await documentRepo.findVisibleCaseId(params.id);   // RLS: null if invisible
    const { case: c, ctx } = await loadAuthorizedCase(user, "document:download", caseId);
    const out = await documentService.issueDownloadUrl(user, c, params.id, ctx);
    return toDownloadUrlDto(out);
  });
```

Sensitive columns (`date_of_birth`, `phone`, `address`, `reason`, `national_id_enc`) are **not** granted to `authenticated`. After `loadAuthorizedCase()` succeeds, the case repository reads them by ID with the service client and the DTO mapper masks them per role.

## 6. Rules that prevent common bypasses

- **404, not 403**, for resources the user may not see — IDs cannot be probed for existence.
- **403** only when the user can see the resource but may not perform the action.
- **UUIDs** for all public IDs (defence in depth; authorization still decides).
- **No mass assignment:** schemas are strict allowlists; `role`, `ownerId`, `status`, `assignedToId` are never accepted by generic update endpoints.
- **Owner and actor come from the session**, never from the body.
- **Admins cannot change their own role**, and cannot read documents or full PII without break-glass.
- **Every denial is audited** as `ACCESS_DENIED`.

## 7. Role-specific response views (masking contract)

| Field | Customer (own) | Team (assigned) | Admin (default) | Admin (break-glass) |
|---|---|---|---|---|
| fullName | Full | Full | Full | Full |
| dateOfBirth | Full | Full | Year only | Full |
| phone | Full | `••• ••• •• 47` | `••• ••• •• 47` | Full |
| address | Full | City only; reveal for full | City only | Full |
| nationalId | `•••• 4417` (no full reveal) | `•••• 4417`; reveal + reason | `•••• 4417` | Reveal + reason |
| internalNotes | Never | ✔ | ✔ | ✔ |
| documents | List + download | List + download (audited) | Metadata only | Download (audited) |
| allowedActions | ✔ | ✔ | ✔ | ✔ |

Implement as three DTO mappers: `toCustomerView`, `toTeamView`, `toAdminView(c, ctx)`.

## 8. Database privileges and Row-Level Security (Supabase)

Postgres roles: migrations run as `postgres` via the Supabase CLI; route handlers use `authenticated` (user client, RLS applies) and `service_role` (service client, server-only). `anon` gets nothing.

Because any user can copy their own access token and call Supabase REST directly, **RLS and column grants are required controls, not a stretch goal** (AC-23).

```sql
-- 1. Deny by default: remove Supabase's default grants, then grant narrowly.
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM public, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM public, anon, authenticated;

-- 2. RLS on every table (a test fails if any public table has rowsecurity = false).
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;   -- … and every other table

-- 3. Helper: the caller's active profile (security definer avoids RLS recursion).
CREATE FUNCTION private.caller_role() RETURNS public.app_role
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() AND p.is_active $$;

-- 4. authenticated: SELECT only, only non-sensitive columns, only visible rows.
GRANT SELECT (id, owner_id, assigned_to_id, status, full_name, national_id_last4,
              created_at, updated_at) ON cases TO authenticated;
CREATE POLICY case_visibility ON cases FOR SELECT TO authenticated USING (
       private.caller_role() = 'ADMIN'
   OR (private.caller_role() = 'CUSTOMER' AND owner_id       = auth.uid())
   OR (private.caller_role() = 'TEAM'     AND assigned_to_id = auth.uid()) );
-- case_notes: TEAM (assigned) / ADMIN only — never CUSTOMER
-- documents, status_changes: same visibility as their case (storage_key not granted)
-- profiles: own row; ADMIN all · audit_events, break_glass_grants: ADMIN only

-- 5. Writes: only through RPC functions, executable only by service_role.
--    Each function does the change AND the audit insert in one transaction.
GRANT EXECUTE ON FUNCTION transition_case(uuid, case_status, case_status, text, uuid, text)
  TO service_role;                                  -- same for every write RPC

-- 6. Audit is append-only for everyone, including service_role.
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, status_changes FROM service_role;
CREATE TRIGGER audit_events_immutable BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION private.reject_change();

-- 7. Storage: bucket case-documents is private; NO storage.objects policies for
--    anon/authenticated, so only the service client can upload or sign.
```

Decision records: [ADR-002](adr/ADR-002-authorization-model.md), [ADR-005](adr/ADR-005-nextjs-fullstack-supabase.md)
