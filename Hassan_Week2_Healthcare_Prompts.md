# SecureFlow Week 2 — Claude Code Prompts for Hassan (Healthcare, UI side)

> **Private file.** Do not commit it to the repository and do not share it. The only shared file is `CLAUDE.md` (in the repo root).

## How to use

1. Make sure the updated `CLAUDE.md` and `docs/healthcare/` are merged.
2. Paste **H-W2-0** once, then **one phase at a time** (H16 → H30).
3. Every phase is a PR. Asad reviews it (A2 with the phase ID, e.g. "H22", and the healthcare frontend review). Merge only on **APPROVE**.
4. Until Junaid's matching J-phase is merged, build components against DTO fixtures and MSW mocks that follow `docs/healthcare/13`; wire pages to `src/server/queries/*` once available.

## Your Week 2 workstream

Permission-aware healthcare interfaces, sensitive-data presentation and masking, secure document workflows, session behaviour, and making sure sensitive information is not unnecessarily exposed client-side.

| Phase | Area | Depends on | Main HC tests |
|---|---|---|---|
| H16 | Healthcare shell: 5 roles, navigation, terminology, PHI-safe titles/URLs | J16 | HC-25 |
| H17 | MFA enrolment & challenge, step-up dialog, role-based idle timeouts, privacy blur | J18 | HC-10, HC-11, HC-24 |
| H18 | Patient portal: profile, appointments, request/cancel | J21, J23 | HC-03 |
| H19 | Patient intake (multi-step), submit, view submitted versions | J24 | HC-15 |
| H20 | Patient documents & "who accessed my record" | J25, J27 | HC-04, HC-26 |
| H21 | Front desk: patient search (POST), registration, demographics edit with conflict handling | J21 | HC-16, HC-29 |
| H22 | Front desk: scheduling, check-in, ID/insurance documents, insurance reveal | J23, J25 | HC-05, HC-06 |
| H23 | Clinician: my patients, patient chart | J26 | HC-01, HC-02 |
| H24 | Clinician: intake review & amend, clinical notes | J24, J26 | HC-15 |
| H25 | Secure document viewer, download, share with patient | J25 | HC-27 |
| H26 | AI intake summary UX | J28 | HC-17, HC-19 |
| H27 | Emergency access UX | J27 | HC-08, HC-09 |
| H28 | Admin console (healthcare): users, MFA reset, care-team assignment, legal hold — no PHI | J22, J29 | HC-07, HC-11 |
| H29 | Privacy officer: audit explorer, access reports, emergency review queue, chain status | J20, J27 | HC-12, HC-13 |
| H30 | Client-side exposure hardening, accessibility, healthcare e2e & demo | all | HC-14, HC-23, HC-24, HC-25 |

---

### H-W2-0 · Kickoff (paste once)

```text
You are my pair programmer for Week 2 of SecureFlow: the healthcare module UI. I am Hassan,
Frontend Product Engineer / UI-UX. I build permission-aware healthcare interfaces,
sensitive-data presentation/masking, secure document workflows, session behaviour, and make
sure sensitive information is not unnecessarily exposed client-side — in the single Next.js
app. Junaid builds the server side (src/server, /api). Asad does not write code; he reviews
every phase for architecture, quality and security.

Before coding:
1. Read CLAUDE.md, docs/healthcare/README.md, 00, 02 (§3 minimum-necessary table), 03, 04,
   05 (§3, §4, §6), 06 (§4), 07 (§2–3), 13, 14, 15, and re-read Week 1 docs/03 §5–7.
2. Summarise in under 25 bullets: what each of the 5 roles may see and do; where PHI must
   never appear (URLs, titles, storage, console, toasts, analytics); MFA/step-up/idle rules;
   document view vs download; emergency-access UX rules; how AI output must be rendered;
   which data the UI receives (DTOs only) and from where (queries vs /api).
3. List missing DTO fields or API details the UI needs; wait for my reply.

Working rules for ALL phases H16–H30:
- Branch: feat/ui-h<N>-<short-name>. Week 1 UI rules still apply (no src/server imports in
  client components, DTO-only props, allowedActions drive buttons, no Server Actions).
- PHI never in URLs/query strings (use POST bodies, opaque IDs), page titles, toasts,
  console, localStorage/sessionStorage/IndexedDB, analytics, error messages.
- Props from Server to Client Components contain only what that screen shows.
- Synthetic data only in fixtures, stories, screenshots (@example.test, MRN-TEST-).
- Tests with exact names (e.g. "H22-T3 ..."), HC ID in the name where applicable;
  component tests (Vitest + RTL + MSW) and Playwright flows; axe on new screens.
- STOP after each phase: files changed, screens built (screenshots with synthetic data),
  test table, PR checklist (incl. healthcare section), open questions.
```

### H16 · Healthcare shell, roles & PHI-safe navigation

```text
Phase H16. Spec: docs/healthcare/04 §1, 02 §4, R22.

Build:
1. Route groups: (patient)/portal/..., (frontdesk)/desk/..., (clinician)/care/...,
   (admin)/admin/..., (privacy)/privacy/... — each layout calls getSessionUser() +
   requireRole(); wrong role → notFound().
2. Navigation per role (labels from docs: "My care", "Front desk", "My patients",
   "Administration", "Privacy"); role badge + display name in header (no email).
3. Rename Week 1 screens/labels (Customer → Patient, Team → Clinician); remove retired case
   screens or redirect to the new ones.
4. Titles: generic per screen ("Patient chart", "Intake review") — never patient names/MRN.
   Breadcrumbs show "Patient" not names.
5. Opaque IDs only in paths (/care/patients/[id]); no query params carrying PHI anywhere.
6. Login warning banner text (configurable): "Authorised use only. Access to patient
   information is monitored."

Test cases:
- H16-T1 navigation items per role match the spec (5 snapshots).
- H16-T2 each role opening another role's area → Not Found, no foreign markup in HTML.
- H16-T3 (HC-25) document.title for every screen contains no seeded name, DOB or MRN.
- H16-T4 no Link/href in the app builds a URL with name/dob/mrn/search params (lint rule or
  test scanning source).

Done when: every role lands in its own area and nothing identifying appears in URLs or titles.
```

### H17 · MFA, step-up & session behaviour

```text
Phase H17. Spec: docs/healthcare/04 §5 rules 6–8, 05 §6, ADR-008.

Build:
1. /mfa/setup: QR code rendered locally from the otpauth URI (no external QR service),
   manual key with copy, verify step, recovery codes shown once with "I have saved them"
   confirmation; codes never stored client-side.
2. /mfa: 6-digit challenge with paste support, recovery-code option, error states, 429
   message.
3. StepUpDialog: password + TOTP; used before sensitive admin actions; retries the action on
   success.
4. Idle timer reads idleTimeoutSeconds from /api/me: warning at timeout − 2 min; logout at
   timeout; cross-tab sync.
5. Privacy blur: on staff screens, after 2 minutes without input, blur all elements marked
   data-phi and show "Move the mouse to continue"; does not log out.
6. Logout clears state and router cache; back button after logout shows the login page.

Test cases:
- H17-T1 (HC-10) workforce user without MFA is routed to /mfa from every staff route.
- H17-T2 QR generated without network calls (assert no external request in Playwright).
- H17-T3 recovery codes not in localStorage/sessionStorage/DOM after confirmation.
- H17-T4 (HC-11) role change triggers StepUpDialog; after success the action completes.
- H17-T5 (HC-24) staff warning at 13 min and logout at 15 (fake timers); patient at 28/30.
- H17-T6 (HC-24) privacy blur after 2 min idle; un-blurs on input.
- H17-T7 (HC-23) back button after logout shows no PHI.

Done when: staff screens require MFA, time out, and hide PHI from passers-by.
```

### H18 · Patient portal: profile & appointments

```text
Phase H18. Spec: docs/healthcare/02 §3 (patient column), 13 (patients, appointments).

Build:
1. /portal: overview — upcoming appointments, intake status per appointment, documents count.
2. /portal/profile: view own profile (patient DTO); edit phone/email/address only with
   version; conflict (409) message with reload option; insurance shown as last-4.
3. /portal/appointments: list; request appointment (date preference, reason category — no
   free-text clinical details here); cancel own REQUESTED/SCHEDULED with confirmation.
4. Buttons from allowedActions; empty states; loading skeletons.

Test cases:
- H18-T1 profile edit form exposes only phone/email/address; payload contains only those +
  version.
- H18-T2 409 on stale version shows conflict message and reload.
- H18-T3 (HC-03) PT-A navigating to PT-B appointment URL → Not Found.
- H18-T4 cancel requires confirmation; disabled after submission (no double submit).

Done when: patients manage only their own profile and appointments with minimal data.
```

### H19 · Patient intake

```text
Phase H19. Spec: docs/healthcare/13 (intakes), HF-1.

Build:
1. /portal/appointments/[id]/intake: multi-step form (reason → symptoms → medications →
   allergies → history → review) using the shared schema; autosave DRAFT via PATCH
   (debounced, not on every keystroke); unsaved-changes guard.
2. Review step shows everything; submit with explicit confirmation "You can't edit after
   submitting; your care team can add corrections".
3. Submitted view: read-only, shows version number and submitted date; history of versions
   if amended by clinician (read-only).
4. Never store draft content in browser storage; never log it.

Test cases:
- H19-T1 each step validates with schema hints; server VALIDATION_FAILED mapped to fields.
- H19-T2 autosave sends PATCH at most once per 2 s while typing (fake timers).
- H19-T3 (HC-15) after submit, all inputs are read-only and no PATCH is possible from UI.
- H19-T4 draft content absent from localStorage/sessionStorage/IndexedDB.
- H19-T5 Playwright: create → autosave → reload keeps draft (server) → submit.

Done when: patients can complete intake safely and cannot change it after submission.
```

### H20 · Patient documents & access report

```text
Phase H20. Spec: docs/healthcare/05 §4, 06 §4, HF-6.

Build:
1. /portal/documents: own uploads + documents shared by the care team; upload with
   category limited to ID_CARD, INSURANCE_CARD, OTHER_CLINICAL (as allowed); view/download
   via secure viewer (H25 component; temporary simple version here).
2. /portal/access-report: table of who accessed my record — role, staff display name,
   friendly action ("viewed your chart", "downloaded a document"), date/time; filters by date;
   explanation text; no internal IDs.

Test cases:
- H20-T1 (HC-04) list shows only DTO items; no category options beyond allowed ones.
- H20-T2 (HC-26) access report shows rows from the API and no content/IDs.
- H20-T3 upload errors (413/415) shown with friendly messages.
- H20-T4 axe passes on both screens.

Done when: patients see their documents and who looked at their record.
```

### H21 · Front desk: search, registration, demographics

```text
Phase H21. Spec: docs/healthcare/02 §3 (front desk), 13 (patients), R22.

Build:
1. /desk/patients: search form (name + DOB, or exact MRN) sent as POST body; results table
   with minimal fields; no search terms in the URL; clear results on navigation away.
2. /desk/patients/new: registration form (legal name, DOB, contact, address, insurance member
   ID, emergency contact) with schema hints.
3. /desk/patients/[id]: demographics (front-desk DTO): insurance as last-4; "Reveal" with
   reason dialog (shows value 30 s then re-masks); emergency contact; edit with version and
   conflict handling.
4. Intake shown as status only ("Received ✓ / Not started"); no clinical content anywhere.

Test cases:
- H21-T1 (HC-29) search never changes the URL; terms absent from history and console.
- H21-T2 (HC-16) concurrent edit → 409 message with "reload latest" and no silent overwrite.
- H21-T3 reveal requires reason ≥ 10 chars; value removed from DOM after 30 s.
- H21-T4 (HC-05) front-desk patient page HTML/RSC payload contains no intake clinical text
  (seeded canary absent).
- H21-T5 registration success → navigates to the new patient page by opaque ID.

Done when: front desk can register and find patients without seeing clinical data.
```

### H22 · Front desk: scheduling, check-in, ID/insurance documents

```text
Phase H22. Spec: docs/healthcare/13 (appointments, documents), 04 matrix.

Build:
1. /desk/schedule: day/week list by clinician with time, patient name, MRN, status; filters;
   create, reschedule (version), check-in, cancel, no-show from allowedActions.
2. Patient page documents tab: only ID_CARD and INSURANCE_CARD; upload with those
   categories; viewer for them.
3. No clinical labels or visit reasons on the schedule (visit type is a neutral code such as
   "New patient", "Follow-up").

Test cases:
- H22-T1 status buttons match allowedActions for each status.
- H22-T2 (HC-06) category select offers only ID_CARD / INSURANCE_CARD.
- H22-T3 (HC-05) no lab/referral documents appear even if a malformed mock returns them
  (UI renders only allowed categories and logs nothing).
- H22-T4 reschedule conflict (409) handled.
- H22-T5 Playwright: schedule → check-in → status updated.

Done when: scheduling and check-in work with front-desk data only.
```

### H23 · Clinician: my patients & chart

```text
Phase H23. Spec: docs/healthcare/13 (chart), HF-2, 04 rules 1–2.

Build:
1. /care/patients: my patients (care team) with next appointment and intake status; search
   limited to own patients (POST).
2. /care/patients/[id]: chart with tabs — Summary, Appointments, Intake, Documents, Notes —
   from getChartForViewer(); each PHI block marked data-phi for privacy blur.
3. Emergency banner if access is via emergency grant (H27 provides the component).
4. Not Found for patients not on the care team (no "request access" link that reveals
   existence — emergency access starts from a separate screen by exact MRN).

Test cases:
- H23-T1 (HC-01) CL-2 opening PT-A chart → Not Found; no chart markup in HTML/RSC.
- H23-T2 (HC-02) after removal from care team, refresh → Not Found.
- H23-T3 chart props contain only clinician DTO keys (inspect RSC payload in Playwright).
- H23-T4 all PHI blocks have data-phi (blur coverage test).

Done when: clinicians see full charts only for their own patients.
```

### H24 · Intake review, amendments & clinical notes

```text
Phase H24. Spec: docs/healthcare/05 §5, 13 (intakes, notes).

Build:
1. Intake tab: latest version, "Mark reviewed", version history list; "Amend" opens a form
   prefilled from the current version with required reason → creates new version; diff view
   between versions (field-level, text).
2. Notes tab: add note; list newest first; "Amend" creates an amendment linked to the
   original (shown together); no edit/delete buttons anywhere.
3. All clinical text rendered as plain text (no HTML).

Test cases:
- H24-T1 (HC-15) no control can modify a submitted version in place; amend requires reason.
- H24-T2 version history and diff render correctly for v1 → v2.
- H24-T3 notes have no edit/delete; amendment shows "Amended" with link to original.
- H24-T4 HTML in a note or intake renders as text.

Done when: clinicians can review and correct without ever overwriting history.
```

### H25 · Secure document viewer, download & share

```text
Phase H25. Spec: docs/healthcare/05 §4, HF-3, HC-27.

Build:
1. DocumentViewer: fetches /view-url on open; images via <img>; PDFs via an <iframe sandbox>
   with no allow-scripts (or a PDF renderer that does not execute document scripts); URL kept only in component state for the viewer's lifetime; closes and
   clears on unmount.
2. Download button: separate call to /download-url, immediate navigation, never stored.
3. Share/unshare with patient (clinician, confirmation dialog explaining the patient will
   see it in the portal).
4. Scan-pending state; integrity-failed state (from DTO) disables view/download with message.

Test cases:
- H25-T1 (HC-27) view and download call different endpoints; each opens a fresh URL.
- H25-T2 iframe/img has no allow-scripts; URL not present in DOM after close.
- H25-T3 share requires confirmation and updates the list badge.
- H25-T4 pending/integrity-failed documents cannot be opened.

Done when: viewing, downloading and sharing are distinct, deliberate and leave no links behind.
```

### H26 · AI intake summary UX

```text
Phase H26. Spec: docs/healthcare/07 §2, ADR-007, HF-5.

Build:
1. "Summarise with AI" button on the intake tab only when allowedActions includes
   "ai:summarise" (flag on + care team).
2. Before the first request show an information notice: data minimised, sent to an approved
   vendor under agreement, output must be verified.
3. Result panel labelled "AI-generated draft — verify before use"; plain text only; Accept /
   Reject buttons; accepted summary shown with label and who accepted; rejected hidden.
4. 503 VENDOR_DISABLED → "AI summary is not available" (no technical details).

Test cases:
- H26-T1 (HC-17) button hidden when flag off; 503 handled gracefully.
- H26-T2 (HC-19) summary containing HTML/script renders as text; no dialog fires.
- H26-T3 accept/reject call the decision endpoint and update the UI.
- H26-T4 label "AI-generated" always visible with the summary.

Done when: clinicians can use AI help without mistaking it for verified clinical content.
```

### H27 · Emergency access UX

```text
Phase H27. Spec: docs/healthcare/04 rule 5, HF-4, HC-08, HC-09.

Build:
1. /care/emergency-access: exact MRN input + reason (≥ 20 chars) + explanation that the
   action is monitored and reviewed; no patient search/browse on this screen.
2. Success → navigates to the chart with a persistent red banner: "Emergency access — ends in
   mm:ss — reason: …"; countdown; on expiry router.refresh() → Not Found.
3. Wrong MRN → generic "No access could be granted" (no hint whether MRN exists).

Test cases:
- H27-T1 (HC-08) reason < 20 chars blocked; wrong MRN shows generic message.
- H27-T2 (HC-09) banner countdown; at 30 min (fake timers) chart disappears.
- H27-T3 banner visible on every chart tab during the grant.

Done when: emergency access is possible but impossible to use quietly.
```

### H28 · Admin console (healthcare) — no PHI

```text
Phase H28. Spec: docs/healthcare/04 rule 4, 13 (admin), ADR-006, ADR-008.

Build:
1. Users: role, active, MFA status; deactivate; MFA reset; role change — all behind
   StepUpDialog; own row locked.
2. Care team: pick patient by name+MRN (admin ref DTO only), pick active clinician, relation,
   optional end date; list and remove assignments (step-up).
3. Legal hold toggle with reason (step-up) on the admin patient ref page.
4. Security events view (logins, MFA, role changes) — no PHI access events (those are for the
   privacy officer).

Test cases:
- H28-T1 (HC-07) admin pages render no DOB, contact, clinical or document data (scan HTML
  with seeded canaries).
- H28-T2 (HC-11) every sensitive action opens StepUpDialog.
- H28-T3 clinician picker lists only active CLINICIAN users.
- H28-T4 own-row role/deactivate controls disabled.

Done when: admins can run the clinic's access without seeing patient health data.
```

### H29 · Privacy officer tools

```text
Phase H29. Spec: docs/healthcare/06 §3–4, checklists/emergency-access-review.md.

Build:
1. /privacy/audit: explorer with filters (patient by MRN via POST, actor, action, emergency,
   outcome, date range), paginated, friendly action names; emergency and denied rows
   highlighted with accessible labels; no clinical content.
2. /privacy/patients/[id]/access-report: full access report for one patient; export as CSV
   (audited, generated server-side, no PHI beyond what the report shows).
3. /privacy/emergency-access: review queue with grant details and the accesses made during
   it (from audit); outcome + notes form following the checklist.
4. Chain status widget: "Audit log verified up to <time>" or red alert if verification failed.

Test cases:
- H29-T1 (HC-12) filters drive POST/params without PHI in the URL.
- H29-T2 review submission updates the queue and requires notes for INAPPROPRIATE.
- H29-T3 (HC-13) chain status shows failure state from a mocked failed verification.
- H29-T4 other roles cannot reach /privacy/* (Not Found).

Done when: the privacy officer can answer "who accessed what, and was it appropriate?".
```

### H30 · Client-side exposure hardening, accessibility, e2e & demo

```text
Phase H30. Requires J16–J29 merged.

Build:
1. Exposure audit across all healthcare screens: RSC payloads, network responses, storage,
   console, toasts, titles, URLs; fix any over-sharing (props smaller than DTO where possible).
2. CSP still strict; no third-party scripts/fonts on authenticated pages; check-bundle
   extended with healthcare patterns (MRN-, "insuranceMemberId", vendor key names).
3. Cache headers on PHI pages (coordinate with Junaid for API); logout/back-button test.
4. Playwright healthcare e2e with seeded users:
   PT-A completes intake → FD-1 checks in → CL-1 reviews, adds note, shares a lab result,
   requests AI summary (mock) and accepts → PT-A sees shared document and access report →
   CL-2 attempts PT-A (Not Found) → CL-2 emergency access → PO-1 reviews it → AD-1 removes
   CL-1 from PT-A → CL-1 loses access.
5. axe on every healthcare screen; keyboard-only run of each role's main flow; mobile
   viewport for the patient portal.
6. docs/plan/week-2-ui-demo-script.md (5–7 minutes, per role).

Test cases:
- H30-T1 (HC-14) canary scan of every page's HTML/RSC, storage and console → zero matches.
- H30-T2 (HC-23) PHI pages return no-store; back after logout shows nothing.
- H30-T3 (HC-25) crawl all routes: no PHI in URLs or titles.
- H30-T4 full e2e passes; axe zero serious/critical.
- H30-T5 full run: lint, typecheck, unit, e2e, build, check:bundle — paste results.

Done when: the healthcare UI can be demoed live and leaks nothing beyond each role's view.
```
