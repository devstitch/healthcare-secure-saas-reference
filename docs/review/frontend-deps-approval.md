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
