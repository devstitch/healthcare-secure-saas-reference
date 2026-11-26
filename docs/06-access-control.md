# 06 — Access-Control Design

> **Week 2 status:** the case workflow and admin break-glass described here are **retired** ([10 §2](10-api-contract.md#2-retired-endpoints), ADR-006, ADR-007). The patterns (policy, 404/403, scoped queries, DTOs, audit, files) still apply; current endpoints and roles are in [healthcare/](healthcare/README.md). Keep this document as the Week 1 baseline.

SecureFlow combines **RBAC** (what a role may do) with **ABAC** (whether it applies to *this* resource: owner, assignee, status, active break-glass grant). Every route calls one central policy module.

## 1. Authentication vs authorization

| | Authentication (AuthN) | Authorization (AuthZ) |
|---|---|---|
| Question | Who are you? | May you do *this* to *this thing*? |
| When | Login, then on every request via session | On **every** request, after AuthN |
| Input | Credentials, session cookie | Trusted session user + resource **loaded from the DB** |
| Output | Session user (`getSessionUser()` / `withApi`) | Allow, or 404 / 403 |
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
// src/server/policy/can.ts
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

## 5. Implementation pattern (mandatory)

```ts
// src/server/policy/authorize.ts
export async function loadAuthorizedCase(user: User, action: Action, caseId: string) {
  const c = await caseRepo.findById(caseId);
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

// Lists are never "load all, then filter" — the query itself is scoped:
export function listCasesFor(user: User, page: Page) {
  const where =
      user.role === "CUSTOMER" ? { ownerId: user.id }
    : user.role === "TEAM"     ? { assignedToId: user.id }
    : {};                                                // ADMIN: all, masked view
  return prisma.case.findMany({ where, take: Math.min(page.size, 50), skip: page.offset });
}

// Every handler follows the same shape:
const { case: c, ctx } = await loadAuthorizedCase(user, "document:download", caseId);
const out = await documentService.issueDownloadUrl(user, c, docId);
return toDownloadUrlDto(out);
```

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

## 8. Database privileges and Row-Level Security

```sql
-- Two DB users: migrations run as sf_migrator, the app runs as sf_app.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON users, sessions, cases, case_notes, documents, break_glass_grants TO sf_app;
GRANT SELECT, INSERT ON audit_events, status_changes TO sf_app;     -- append-only
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, status_changes FROM sf_app;

-- Defence in depth (Thursday stretch goal): RLS mirrors the policy module
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
CREATE POLICY case_visibility ON cases USING (
     current_setting('app.role') = 'ADMIN'
  OR owner_id       = current_setting('app.user_id')::uuid
  OR assigned_to_id = current_setting('app.user_id')::uuid );
-- withUserContext() runs SET LOCAL app.user_id / app.role inside each transaction
```

Decision record: [ADR-002](adr/ADR-002-authorization-model.md)
