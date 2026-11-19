# ADR-006: Admin case view exposes active break-glass grant metadata

- Status: Proposed (needs Asad approval — frontend review F-29)
- Date: 2026-11-19

## Context

Admin break-glass (docs/04 DF-6, docs/06 §7) must show a banner + countdown on
every admin case view and re-mask when the grant expires. Round-2 review F-25
required loading the active grant from the server (`breakGlassExpiresAt` on the
case DTO or a dedicated GET). Client-only grant state was lost after navigating
from the list to the detail page.

## Decision

Extend the **Admin** case detail view only with two optional fields when an
active grant exists for the current admin:

- `breakGlassExpiresAt` — ISO timestamp
- `breakGlassReason` — grant reason (already audited at start)

Documented in `docs/10-api-contract.md`. Populated by `breakGlassRepo.activeFor`
→ `PolicyCtx` → `toAdminView`. Omitted when inactive. Never returned to
CUSTOMER or TEAM views.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| New `GET /api/admin/break-glass/:caseId` | Explicit endpoint | Extra round-trip; new endpoint needs docs/10 + tests; UI still needs grant on first paint |
| sessionStorage hand-off from list → detail | No contract change | Lost on refresh / new tab; not server truth |
| **Optional fields on AdminCaseView (chosen)** | Same GET; fail-closed when absent; matches F-25 required fix | Contract delta (this ADR) |

## Security consequences

- Fields are derived from the admin’s own grant row; no cross-admin leakage.
- Reason is staff free text (docs/01 class D3) — already treated like note body;
  never logged in access logs.
- Expiry drives client remask; authorization for reveal/download remains
  server-side via `activeBreakGlass` (policy), not these DTO fields.
- Tests: unit `safe-next-path` unrelated; break-glass web tests; R3 audit
  verified banner + remask without reload.

## Other consequences

- UI branch temporarily carried the docs/10 edit and server wiring
  (`case-views`, `policy/types`, `break-glass.repo`). Prefer a follow-up
  server PR that owns those files once this ADR is Accepted.
