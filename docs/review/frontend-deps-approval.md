# Frontend dependency approval request (F-06)

Branch: FrontendDevelop · Owner: Hassan · Reviewer: Asad

These UI workstream packages were added for the Next.js App Router frontend. Please approve
(or request removals) before merge. 

| Package | Purpose | Licence |
|---|---|---|
| `@radix-ui/react-label` | Accessible form labels (shadcn) | MIT |
| `@radix-ui/react-slot` | Button `asChild` composition (shadcn) | MIT |
| `@tanstack/react-query` | Client cache for `/api` interactions after Server Component hydration | MIT |
| `class-variance-authority` | Variant classes for UI primitives | Apache-2.0 |
| `clsx` | Conditional classNames | MIT |
| `lucide-react` | Icons (password visibility, etc.) | ISC |
| `tailwind-merge` | Conflict-free Tailwind class merge | MIT |
| `tailwindcss` / `@tailwindcss/postcss` | Styling | MIT |
| `@testing-library/react` / `jest-dom` / `user-event` | Component tests (web project) | MIT |
| `jsdom` | Vitest DOM environment | MIT |
| `msw` | API mocks for unit/web tests only | MIT |
| `@axe-core/playwright` | Accessibility e2e (H15) | MPL-2.0 |
| `sonner` | shadcn toast notifications | MIT |

## Server / CI edits on the UI branch

Any behaviour-preserving edits under `src/server/**`, `prisma/seed.ts`, or
`.github/workflows/ci.yml` that are not required for the UI findings above should be
reviewed by Junaid or moved to a server PR. Seed password handling (F-07) and CI
`SEED_PASSWORD` generation are intentional UI/e2e security fixes on this branch.

## Server-file review (Junaid, 2026-11-17)

Reviewed the UI-branch edits to `src/server/**` (diff `2e25a04..main`):

| File | Change | Verdict |
|---|---|---|
| `src/server/crypto/field-crypto.ts` | Keyring `Record` → `Map`; `setKeyringForTests` accepts both | ✅ Same behaviour. Unknown or `__proto__`-style versions can no longer hit inherited properties. Covered by J10-T7..T11. |
| `src/server/http/errors.ts` | Status table `Record` → `Map`, `?? 500` fallback | ✅ Same mapping for every `ErrorCode`; fallback is fail-safe. Covered by J5-T3..T6. |
| `src/server/storage/file-inspector.ts` | Magic-byte table `Record` → `Map` | ✅ Same allowlist (pdf/jpg/jpeg/png). Safer: an extension such as `.constructor` used to resolve an inherited property (→ 500); it now gets 415. Covered by J12-T2..T5. |
| `src/server/config/env.ts` | `readEnvExampleKeys` resolves its (test-only) path before reading | ✅ No runtime effect; used only by J3-T8. |
| `prisma/seed.ts` | `SEED_PASSWORD` mandatory (F-07) | ✅ Accepted. Follow-up fix `71e86cc`: the seed no longer prints the password (CodeQL `js/clear-text-logging`, SEED-T1). |
| `.github/workflows/ci.yml` | Random `SEED_PASSWORD` per run (F-07) | ✅ Accepted. Follow-up `1c99e66`: the e2e step never ran (glob never matched); it now always runs and fails on zero specs (CI-E2E-T1). |

## Decision

**Approved** by Asad (architecture review), 2026-11-27: every package in the table above, as listed.
A new package still needs its own approval (CLAUDE.md: ask before adding a dependency).
