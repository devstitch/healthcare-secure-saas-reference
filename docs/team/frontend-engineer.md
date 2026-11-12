# Frontend Engineer — Frontend Product Engineer / UI/UX

**Owns:** permission-aware frontend behaviour · session handling · secure document workflows · masking / sensitive-data presentation · no client-side leakage

## Mission

Build a UI that makes the secure path the easy path: it reflects the server's permission decisions, presents sensitive data carefully, and leaks nothing about secrets or internals to the browser.

**Your area (per [ADR-005](../adr/ADR-005-nextjs-fullstack-supabase.md)):** everything in `apps/web` **except** `src/app/api/**`, `src/server/**` and `src/proxy.ts` (Backend Engineer), plus the bundle-leak script and Playwright e2e tests.

**Your spec:** [03 §6](../03-architecture.md#6-frontend-architecture-appsweb) · [06 §7 masking views](../06-access-control.md#7-role-specific-response-views-masking-contract) · [09 error contract](../09-security-approach.md#1-error-contract) · [10 API contract](../10-api-contract.md)

## What I will do

- Customer, Team Member and Admin experiences.
- Session handling with cookies only, idle-timeout UX and clean logout.
- Masking, the reveal-with-reason flow, secure document upload/download.
- Ensure no secrets, internal URLs, stack traces or PII leak through the bundle, console, analytics or error pages.

## How I will do it (step by step)

1. **API client** — one wrapper calling same-origin `/api/*` with `credentials: 'same-origin'`; no tokens in localStorage/sessionStorage; **never** import `@supabase/*` or anything from `src/server/**` in UI code; on 401 clear all cached data and redirect to login.
2. **Route guards from `/api/me`** — load the user once; gate routes by role for usability (Server Components may call `getCurrentUser()` for guards only); rely on the API for enforcement. **No Server Actions** — never write `"use server"`; every mutation calls a documented `/api` route (CI rejects Server Actions).
3. **Use `allowedActions`** — show buttons only when the API allows the action; never re-implement policy in the UI.
4. **Masking** — display masked values as received; the reveal dialog requires a reason, shows the value for 30 seconds, then re-masks and drops it from state/cache.
5. **Uploads** — client-side type/size checks (UX only), progress indicator, friendly errors for 413/415/409; no inline preview of untrusted files.
6. **Downloads** — request a fresh signed URL on each click and open it immediately; never store or display the URL.
7. **Errors** — map the error contract to friendly messages; 404 and 403 pages reveal nothing about whether a record exists; show `requestId` for support.
8. **Hardening** — strict CSP (nonce from `proxy.ts`); no `dangerouslySetInnerHTML` with user data; no `NEXT_PUBLIC_*` variables needed (do not add any without Principal Engineer approval); production source maps off; no PII in console logs or analytics.
9. **Bundle-leak check** — with Backend Engineer, a CI script that scans the built client bundle for secret-like strings, Supabase key prefixes, the Supabase URL and `SUPABASE_*` env names.
10. **Admin UX** — break-glass requires a reason and shows a visible countdown banner; audit viewer highlights break-glass and denied events.

## Screens

| Role | Screens |
|---|---|
| Customer | Login/register · My cases · Case form (draft) · Case detail (status history, documents, respond to info request) |
| Team Member | Assigned cases · Case review (masked fields, reveal, documents, notes, transitions) |
| Admin | Users · Case assignment · Audit log viewer · Break-glass dialog |
| All | Not found / forbidden · Session expired · Error with requestId |

## Day by day

| Day | Focus |
|---|---|
| Monday | Scaffold, layout, auth screens, API client, session handling |
| Tuesday | Customer dashboard, case form with validation hints, `/me` route guards |
| Wednesday | Upload/download UX, masked fields, reveal dialog, Team Member assigned-cases view |
| Thursday | Admin console (users, assignment, audit viewer, break-glass), CSP, bundle-leak check |
| Friday | Polish, fix QA findings, run the role walkthrough in the demo |

## Inputs and handoffs

- **From Principal Engineer:** API contract, masking views, `allowedActions`, session and CSP rules.
- **From Backend Engineer:** endpoints and seeded demo accounts.
- **To QA Lead:** UI states to test (expired session, forbidden page, reveal timeout, upload errors).

## Done when

- [ ] No auth token is readable by JavaScript; logout and expiry fully clear client state.
- [ ] Every action button is driven by `allowedActions`; sensitive values masked by default.
- [ ] AC-17 and AC-18 pass; CSP active in the production build.
