









































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































































# SecureFlow — Claude Code Prompts for Hassan (Frontend)

> **Private file.** Do not commit it to the repository and do not share it. The only shared file is `CLAUDE.md` (in the repo root).

## How to use

1. Make sure `CLAUDE.md` is in the repo root (Asad commits it once).
2. Open Claude Code in the repo and paste the **kickoff prompt** once.
3. Then paste **one phase at a time**, in order. Claude Code stops after each phase with test results and the PR security checklist.
4. Open a PR for each phase. Asad reviews it; merge only after **APPROVE**.
5. If Asad requests changes, paste his findings into Claude Code and ask it to fix them on the same branch.
6. Until Junaid's endpoints are ready, build against MSW mocks that follow `docs/10`; switch to the real API in H15.

---

# Hassan — Frontend Product Engineer / UI-UX

**15 phases.** Paste **H0** once, then one phase at a time. Until Junaid's endpoints exist, build against **MSW mocks** that follow `docs/10` exactly, then switch to the real API. Every phase lists named test cases (`H<phase>-T<n>`).

| Phase | Area | Main ACs covered |
|---|---|---|
| H1 | Next.js scaffold, tooling, test setup | — |
| H2 | Build & config safety | AC-17 |
| H3 | API client, error contract, mocks | AC-14 (UI side) |
| H4 | Auth pages | AC-16 (UI side) |
| H5 | Session handling & route guards | AC-15, AC-21 |
| H6 | Layout, navigation, error pages | AC-01 (UI side) |
| H7 | Customer: case list & form | AC-05 (UI side) |
| H8 | Customer: case detail & respond | — |
| H9 | Team: assigned cases & review | AC-04 (UI side) |
| H10 | Reveal flow | AC-22 |
| H11 | Document upload | AC-11 |
| H12 | Document download | AC-03, AC-10 |
| H13 | Admin: users, assignment, audit viewer | AC-07, AC-09 |
| H14 | Break-glass UX & security hardening | AC-08, AC-17, AC-18 |
| H15 | End-to-end walkthrough, accessibility, demo | All |

### H0 · Kickoff (paste once)

```text
You are my pair programmer for the SecureFlow frontend. I am Hassan, Frontend Product
Engineer / UI-UX. I build ALL frontend work described in docs/: apps/web, permission-aware
UI, session handling, secure document workflows, masking and sensitive-data presentation,
the bundle-leak check, and making sure no secrets or sensitive implementation details leak
client-side. Asad does not write code; he reviews every phase for architecture, quality
and security, so the UI must follow the docs exactly.

Before coding:
1. Read CLAUDE.md, docs/03 §6, docs/06 §1 and §7, docs/09 §1, §2, §5, §9, docs/10 (all)
   and docs/team/hassan.md.
2. Summarise in under 20 bullets: how auth works from the browser, what the UI may and may
   not decide, masking views per role, reveal flow, download flow, error contract.
3. List any API detail missing from docs/10 that the UI needs. Wait for my reply.

Working rules for ALL phases H1–H15:
- Branch per phase: feat/web-h<N>-<short-name>.
- The UI never decides access: actions come from allowedActions; the API enforces.
- No tokens or sensitive values in localStorage/sessionStorage/IndexedDB, URLs, page titles,
  console, or analytics. Never use dangerouslySetInnerHTML with user data.
- Write the listed tests with their exact names (Vitest + React Testing Library for
  components, Playwright for flows, MSW for API mocks matching docs/10).
- Run: npm run lint && npm run typecheck && npm test (web) and Playwright where listed;
  paste real results.
- Accessible by default: labels, focus management, keyboard support, WCAG AA contrast.
- STOP after each phase and report: files changed, screenshots/description of screens,
  test results table, PR security checklist, open questions.
```

### H1 · Scaffold, tooling, test setup

```text
Phase H1 — Next.js foundation. Spec: CLAUDE.md stack, docs/03 §6.

Build:
1. apps/web with Next.js App Router, TypeScript strict, ESLint (next + jsx-a11y +
   no-restricted-syntax for dangerouslySetInnerHTML), Prettier.
2. Folder structure: app/(public)/login, app/(public)/register, app/(customer)/cases,
   app/(team)/review, app/(admin)/admin, components/, lib/, mocks/, tests/.
3. Minimal design system: Button, Input, Textarea, Select, Badge (status), Table, Dialog,
   Banner, Toast, EmptyState, Spinner — accessible, keyboard friendly.
4. Vitest + React Testing Library + jsdom; MSW (browser + node) with handlers stubbed;
   Playwright configured against `next start`.
5. Scripts: dev, build, start, lint, typecheck, test, test:e2e.

Test cases:
- H1-T1 Button renders, is focusable, fires onClick with keyboard Enter/Space.
- H1-T2 Dialog traps focus and closes on Escape, returning focus to the trigger.
- H1-T3 ESLint fails on dangerouslySetInnerHTML (demonstrate, then remove).
- H1-T4 Playwright smoke: home page loads with no console errors.

Done when: components and test tooling are ready for feature work.
```

### H2 · Build & config safety

```text
Phase H2 — nothing secret can reach the browser. Spec: docs/09 §8–9, AC-17.

Build:
1. lib/config.ts: the ONLY place reading env in the web app; exposes NEXT_PUBLIC_API_URL
   only, validated with Zod at build time.
2. next.config: productionBrowserSourceMaps: false; poweredByHeader: false; reactStrictMode.
3. scripts/check-bundle.mjs: after `next build`, scan .next/static/**/*.js for:
   AWS key patterns (AKIA[0-9A-Z]{16}), "-----BEGIN", DATABASE_URL, S3_SECRET,
   FIELD_ENCRYPTION_KEY, "password=", and any process.env name not starting with
   NEXT_PUBLIC_. Exit 1 with file + pattern on match. npm run check:bundle.
4. ESLint rule: process.env only allowed in lib/config.ts.

Test cases:
- H2-T1 config throws at build when NEXT_PUBLIC_API_URL is missing or not a URL.
- H2-T2 check-bundle passes on a clean build.
- H2-T3 check-bundle fails when a fixture file containing "AKIAABCDEFGHIJKLMNOP" is placed
  in a temp static dir (test against a fixture, not the real build).
- H2-T4 check-bundle fails on a non-public env name (e.g. DATABASE_URL) in a fixture.
- H2-T5 production build emits no .map files under .next/static.

Done when: a secret in client code fails the build.
```

### H3 · API client, error contract, mocks

```text
Phase H3 — data access layer. Spec: docs/09 §1, docs/10 §1–3.

Build:
1. lib/api/client.ts: fetch wrapper — credentials 'include', JSON only, timeout via
   AbortController, X-Request-Id propagation optional, never logs bodies.
2. lib/api/errors.ts: ApiError {status, code, message, requestId, fields?}; parse the error
   contract; unknown shapes → generic ApiError("INTERNAL").
3. Typed endpoint functions for every route in docs/10 (auth, me, cases, transitions,
   reveal, notes, documents, download-url, admin/*) using types from @secureflow/schemas.
4. TanStack Query (or equivalent) with: no persistence to storage; queryClient.clear()
   exported for logout; reveal responses never cached.
5. mocks/handlers.ts: MSW handlers implementing docs/10 including role-specific masked
   responses, 401/403/404/409/413/415/429 cases, and allowedActions.
6. Global 401 handling: clear query cache and redirect to /login?expired=1.

Test cases:
- H3-T1 client sends credentials: 'include' on every request.
- H3-T2 error contract parsed into ApiError with code and requestId.
- H3-T3 VALIDATION_FAILED fields mapped by path.
- H3-T4 non-JSON 500 → generic INTERNAL error, no raw text shown.
- H3-T5 any 401 → cache cleared + redirect called.
- H3-T6 reveal query/mutation result is not stored in the query cache.
- H3-T7 no endpoint function writes to localStorage/sessionStorage (spy assertion).

Done when: every screen can be built against mocks that match the contract.
```

### H4 · Auth pages

```text
Phase H4 — register, login, logout. Spec: docs/09 §2, DF-1.

Build:
1. /register: email + password with client hints (12–128 chars) from shared schema;
   generic success message ("If this email can be registered, you can now sign in") —
   never "email already exists".
2. /login: generic error "Invalid email or password"; on 429 show "Too many attempts,
   try again in N minutes" using Retry-After; disable button while submitting;
   autocomplete="current-password"/"new-password" set correctly.
3. Logout button: POST /auth/logout → queryClient.clear() → redirect /login.
4. Password field show/hide toggle; no password in component state after submit.

Test cases:
- H4-T1 register shows the same message for new and existing emails (two MSW scenarios).
- H4-T2 login with wrong password shows the generic message only.
- H4-T3 429 shows retry message with minutes from Retry-After.
- H4-T4 password shorter than 12 shows a client hint and does not call the API.
- H4-T5 after logout, cached case data is gone (query cache empty) and route is /login.
- H4-T6 Playwright: login sets no localStorage/sessionStorage entries.

Done when: auth screens never reveal whether an account exists.
```

### H5 · Session handling & route guards

```text
Phase H5 — session lifecycle. Spec: docs/09 §2 (idle 30 min, absolute 8 h), docs/06 §1.

Build:
1. SessionProvider: loads GET /me once; exposes user {id, role}; loading and unauthenticated
   states.
2. Route guards per area (customer, team, admin) for usability; wrong role → redirect to
   the user's home; code comment: "API enforces access; this is UX only".
3. Idle timer: warning dialog at 28 minutes of inactivity with "Stay signed in" (calls /me)
   and "Sign out"; at 30 minutes clear state and go to /login?expired=1.
4. /login?expired=1 shows "Your session expired".
5. Cross-tab: logout in one tab logs out other tabs (BroadcastChannel; no sensitive data in
   messages).

Test cases:
- H5-T1 unauthenticated user visiting /cases → /login.
- H5-T2 CUSTOMER visiting /admin → redirected to /cases (no admin UI rendered first).
- H5-T3 idle warning appears at 28 min (fake timers); "Stay signed in" calls /me.
- H5-T4 at 30 min, cache cleared and redirect with expired message (AC-15 UI side).
- H5-T5 /me returns 401 mid-session (deactivated user) → logout flow (AC-21 UI side).
- H5-T6 logout in tab A triggers logout in tab B (Playwright two pages).

Done when: session state can never outlive the server session in the UI.
```

### H6 · Layout, navigation, error pages

```text
Phase H6 — app shell. Spec: docs/06 §6, docs/09 §1.

Build:
1. Role-aware navigation: Customer (My cases), Team (Assigned cases), Admin (Users, Cases,
   Audit log). Items rendered only for the current role.
2. NotFound page used for BOTH 404 and 403 on resource pages: "We couldn't find that page"
   — no hint whether the record exists.
3. Error boundary page: friendly message + requestId + "copy request ID" button; no stack.
4. Page titles never include PII (e.g. "Case review", not the customer's name).
5. Toast system for success/error with no sensitive content.

Test cases:
- H6-T1 navigation items per role match the spec (3 snapshots).
- H6-T2 resource page receiving 404 and 403 renders identical NotFound output (AC-01 UI).
- H6-T3 error boundary shows requestId and no stack trace.
- H6-T4 document.title on case pages contains no name/email/ID (assert against fixtures).

Done when: forbidden and missing look the same to the user.
```

### H7 · Customer: case list & form

```text
Phase H7 — create and edit cases. Spec: docs/10 CreateCase/UpdateCase, docs/06 §7 customer view.

Build:
1. /cases: paginated list (status badge, created date, masked nationalId); empty state with
   "Start a new case".
2. /cases/new and /cases/[id]/edit: form built from shared Zod schema (fullName, DOB, phone
   E.164 with country selector, address, nationalId, reason). Client validation for hints;
   server VALIDATION_FAILED mapped to fields.
3. The form only sends allowed fields (no status, ownerId, assignedToId) — build payload
   from the schema type, not from a spread of state.
4. nationalId input: autocomplete="off", masked after save; never prefilled in full on edit
   (show "•••• 4417, enter a new value to replace").
5. Edit button shown only when allowedActions includes "update".

Test cases:
- H7-T1 list renders masked IDs only; pagination works.
- H7-T2 invalid phone/DOB shows hints; valid form posts exactly the schema fields.
- H7-T3 submitted payload never contains status/ownerId/assignedToId (MSW request assertion).
- H7-T4 server VALIDATION_FAILED for "phone" highlights the phone field without echoing values.
- H7-T5 edit page for a case without "update" in allowedActions shows read-only view.
- H7-T6 full nationalId never present in the DOM after save (query DOM text).

Done when: customers can create and edit drafts with no way to send privileged fields.
```

### H8 · Customer: case detail & respond

```text
Phase H8 — case detail. Spec: docs/10 §4 state machine, allowedActions.

Build:
1. /cases/[id]: summary (customer view), status timeline (StatusChange history visible to
   the customer: status + date only, no internal notes or actor names beyond "DevStitch team").
2. Actions bar driven ONLY by allowedActions: Edit, Upload, Submit, Respond.
3. Submit: confirmation dialog; handles 409 (e.g. no documents) with a clear message.
4. INFO_REQUESTED: shows the team's message and a response form + optional new document,
   then transition back to IN_REVIEW.
5. Optimistic UI is NOT used for transitions — wait for the server.

Test cases:
- H8-T1 actions shown match allowedActions exactly (table of 4 scenarios).
- H8-T2 Submit with zero documents → 409 message shown, status unchanged.
- H8-T3 respond flow posts the transition and refreshes the timeline.
- H8-T4 internal notes never render in customer view even if present in a malformed mock.
- H8-T5 Playwright: customer journey DRAFT → upload → SUBMITTED.

Done when: the customer can only do what the API says they can.
```

### H9 · Team: assigned cases & review

```text
Phase H9 — team member experience. Spec: docs/06 §7 team view, docs/10 §4.

Build:
1. /review: list of assigned cases (from GET /cases as TEAM), filters by status.
2. /review/[id]: team view — masked phone/nationalId, city-only address, documents list,
   internal notes panel (add note), status actions from allowedActions with required reason
   inputs (Info request message, Approve/Reject reason).
3. Handle 403 (role) and 409 INVALID_TRANSITION with clear, non-technical messages.
4. MaskedField component displaying exactly what the API returns, with a "Reveal" button
   only if allowedActions includes "reveal" (dialog built in H10).

Test cases:
- H9-T1 list shows only cases returned by the API (no client-side role filtering logic).
- H9-T2 opening a non-assigned case (mock 404) shows NotFound (AC-04 UI).
- H9-T3 Approve without reason is blocked client-side; with reason posts transition.
- H9-T4 409 INVALID_TRANSITION shows "This case has changed, please refresh".
- H9-T5 Reveal button hidden when "reveal" not in allowedActions.
- H9-T6 note added appears in the panel; note text rendered as plain text.

Done when: team members see exactly the masked team view and nothing more.
```

### H10 · Reveal flow

```text
Phase H10 — reveal with reason. Spec: DF-5, docs/09 §3, AC-22.

Build:
1. RevealDialog: field label, mandatory reason (10–300 chars), explanation that the action
   is audited; submit → POST /cases/:id/reveal.
2. On success: show value in a read-only box for 30 seconds with a visible countdown and a
   "Hide now" button; then re-mask, clear from component state, and do not cache it.
3. Copy button optional: copies value, then clears the clipboard reminder text (do not read
   the clipboard). No value in console, title, URL or toast.
4. 429 → "Reveal limit reached"; 403/404 → generic message.
5. Customer view: no reveal button (they only see last-4).

Test cases:
- H10-T1 submit disabled until reason has ≥ 10 characters.
- H10-T2 success shows value, countdown runs, value removed from DOM after 30 s (fake timers).
- H10-T3 "Hide now" removes the value immediately.
- H10-T4 value never written to storage, title, or console (spies).
- H10-T5 429 shows limit message; 404 shows generic message.
- H10-T6 customer case page has no reveal control.

Done when: a revealed value exists in the UI only briefly and only for the right role.
```

### H11 · Document upload

```text
Phase H11 — secure upload UX. Spec: docs/09 §5, DF-3, AC-11.

Build:
1. Uploader: drag-and-drop + file picker; accept="application/pdf,image/jpeg,image/png";
   client checks: ≤ 10 MB, type by extension and file.type (UX only), max 5 per case
   (count from server data).
2. One file per request; progress bar; cancel upload.
3. Server errors: 413 "File is larger than 10 MB", 415 "Only PDF, JPG or PNG files",
   409 "This case already has 5 documents", 403/404 generic.
4. After upload show sanitised name (from server), size, scan status badge
   (Pending/Ready). No inline preview of any uploaded file.
5. Uploader visible only when allowedActions includes "upload".

Test cases:
- H11-T1 11 MB file rejected client-side without a request.
- H11-T2 .exe file rejected client-side; renamed .exe that passes client check → server 415
  shown correctly (MSW).
- H11-T3 413/415/409 messages exactly as specified.
- H11-T4 displayed filename comes from the server response, not the local file name.
- H11-T5 no <img>/<iframe>/<object> preview of uploaded documents anywhere (DOM assertion).
- H11-T6 uploader hidden when "upload" not allowed.

Done when: uploads give clear feedback and never render untrusted files.
```

### H12 · Document download

```text
Phase H12 — secure download UX. Spec: DF-4, ADR-003, AC-03, AC-10.

Build:
1. Download button per document: on click call GET /documents/:id/download-url, then
   immediately navigate to the URL (window.location.assign) — never store it in state
   beyond the click handler, never render it, never log it.
2. Disabled with tooltip while scanStatus !== "CLEAN".
3. Handle 404/403 generically; 429 "Too many downloads, wait a minute".
4. Team and customer use the same component; admin sees metadata only (download hidden
   unless allowedActions includes "download", i.e. active break-glass).

Test cases:
- H12-T1 each click requests a fresh URL (two clicks → two API calls).
- H12-T2 URL never appears in the DOM, title, storage or console.
- H12-T3 button disabled for PENDING documents.
- H12-T4 404 shows generic error (AC-03 UI).
- H12-T5 admin without break-glass sees no download button.

Done when: download links are single-use from the UI's perspective and never exposed.
```

### H13 · Admin: users, assignment, audit viewer

```text
Phase H13 — admin console. Spec: docs/10 admin endpoints, docs/06 §3.

Build:
1. /admin/users: table (email, role, active, last login), role select and deactivate with
   confirmation; current admin's own row has role/deactivate controls disabled.
2. /admin/cases: all cases (admin masked view), assign dialog listing active TEAM users.
3. /admin/audit: filters (action, actor, resource, outcome, date range), paginated table;
   rows for BREAK_GLASS_* and ACCESS_DENIED highlighted; reason column shown; no field
   values (the API never sends them).
4. All admin pages behind admin route guard + server 403 handling.

Test cases:
- H13-T1 own row role/deactivate controls disabled (AC-09 UI).
- H13-T2 deactivate requires confirmation and refreshes the list.
- H13-T3 assign dialog lists only active TEAM users from the API response.
- H13-T4 audit filters build the correct query string; pagination works.
- H13-T5 break-glass and denied rows have the highlight style and an accessible label.
- H13-T6 TEAM user visiting /admin → redirected; API 403 also handled (AC-07 UI).

Done when: admins can operate without any silent access to sensitive data.
```

### H14 · Break-glass UX & security hardening

```text
Phase H14 — break-glass and client hardening. Spec: DF-6, docs/09 §9, AC-08, AC-17, AC-18.

Build:
1. Break-glass dialog on admin case page: reason 20–500 chars, warning that it is flagged
   and time-limited; on success show a persistent red banner with a 15-minute countdown and
   the reason; when it ends, refetch the case (masked again).
2. Security headers for the web app (next.config headers or middleware):
   Content-Security-Policy with default-src 'self'; script-src 'self' plus nonce if needed
   (no 'unsafe-inline' for scripts); connect-src 'self' + API origin; img-src 'self' data:;
   frame-ancestors 'none'; object-src 'none'; base-uri 'self'. Plus X-Content-Type-Options,
   Referrer-Policy no-referrer, Permissions-Policy minimal.
3. Remove any console.* from production builds (compiler option or lint rule).
4. Audit the app for PII in: localStorage/sessionStorage/IndexedDB, URLs (no names/IDs in
   query strings), page titles, analytics (none), error messages.

Test cases:
- H14-T1 break-glass reason < 20 chars blocked; success shows banner with countdown.
- H14-T2 banner ends at 15 min (fake timers) and case refetches masked.
- H14-T3 Playwright: response headers include the CSP and frame-ancestors 'none'.
- H14-T4 Playwright stored XSS: reason "<img src=x onerror=alert(1)>" and
  "<script>alert(1)</script>" render as text; no dialog fires (AC-18).
- H14-T5 Playwright: after a full journey, localStorage and sessionStorage are empty.
- H14-T6 check-bundle passes on the production build (AC-17).

Done when: the browser holds nothing sensitive and injected script cannot run.
```

### H15 · End-to-end walkthrough, accessibility & demo

```text
Phase H15 — integrate with the real API and prepare the demo.

Build:
1. Switch from MSW to the real API (docker compose); keep MSW for unit tests only.
2. Playwright E2E with seeded users:
   Customer A creates case → uploads PDF → submits;
   Admin assigns to T1; T1 reviews → requests info; Customer A responds;
   T1 reveals nationalId with reason → approves; Admin closes;
   Admin views audit log and sees every step.
3. Negative E2E: Customer A tries B's case URL (NotFound); T2 opens T1's case (NotFound);
   Customer opens /admin (redirect); admin download without break-glass (no button / 403).
4. Accessibility pass with @axe-core/playwright on every main page; fix serious/critical.
5. docs/plan/frontend-demo-script.md: 5-minute Customer → Team → Admin walkthrough with0 
   what to point out (masking, reveal, allowedActions, break-glass, audit).

Test cases:
- H15-T1 happy-path E2E passes against the real API.
- H15-T2 each negative E2E passes.
- H15-T3 axe: zero serious/critical violations on login, cases, case detail, review,
  admin users, audit.
- H15-T4 full run: lint, typecheck, unit tests, e2e, build, check:bundle — paste results.

Done when: the demo can run live end-to-end with no surprises.
```
