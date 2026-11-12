# QA Lead — Product Delivery Manager & QA Lead

**Owns:** security acceptance criteria · adversarial testing of authorization bypass, cross-user access, admin restrictions, private-file access, logging exposure and other misuse cases

## Mission

Prove the controls work by trying hard to break them, and turn every attack into an automated test that keeps protecting the product.

**Your spec:** [05 threat model](../05-threat-model.md) · [06 access control](../06-access-control.md) · [07 acceptance criteria](../07-security-acceptance-criteria.md) · [09 error contract](../09-security-approach.md)

## What I will do

- Write the security acceptance criteria ([07](../07-security-acceptance-criteria.md)) from the architecture and threat model.
- Build the automated attack suite in `tests/security/` (AC-01..AC-24), including direct calls to Supabase REST/Storage/Auth with a user's own token (AC-23).
- Run manual adversarial testing and record evidence.
- Track findings to closure and lead the live "break it" demo segment.
- Keep the delivery board honest: a control is done only when its attack test is green in CI.

## How I will do it (step by step)

1. **Derive criteria** — for every control in the data flows and threat model, write Given/When/Then with an AC ID.
2. **Set up fixtures** — Customers A and B, Team T1 (assigned) and T2 (not assigned), Admin X, cases in each status with documents.
3. **Build helpers** — `loginAs(role)`, `captureLogs()`, canary values for leakage tests.
4. **Write tests before features finish** — IDOR and mass-assignment tests on Tuesday should fail red first, then go green when Backend Engineer's code lands.
5. **Manual testing** with browser dev tools and an intercepting proxy (OWASP ZAP or Burp Suite Community): replay requests with swapped IDs, edited bodies, removed cookies, altered `Origin` headers, replayed signed URLs.
6. **Check outputs, not only status codes** — response bodies for unmasked data, logs for canaries, the audit log for expected events.
7. **Record evidence** per test in [../qa/test-log.md](../qa/test-log.md): request, response, screenshot, expected vs actual.
8. **Report findings** as GitHub issues with severity, steps to reproduce and the AC ID.
9. **Regression rule** — every fix includes a test that would have caught it.
10. **Prepare the demo** — 5–6 scripted live attacks plus the CI suite run.

## Attack ideas checklist (beyond AC-01..22)

- [ ] Change IDs in every path, query and body parameter
- [ ] Replay a request after the case changed status
- [ ] Call admin routes as Team and Customer
- [ ] Upload a polyglot file (valid PNG header + script)
- [ ] Double-submit transitions quickly (race)
- [ ] Very long strings, unicode, null bytes in every text field
- [ ] Check `Cache-Control` on reveal responses
- [ ] Look for PII in browser storage, URLs, page titles and analytics calls

## Day by day

| Day | Focus |
|---|---|
| Monday | Acceptance criteria v1, fixtures plan, test harness setup |
| Tuesday | IDOR, list-scoping and mass-assignment tests (AC-01..AC-05) |
| Wednesday | Upload abuse, signed-URL expiry, log and error leakage (AC-10..AC-14); exploratory session |
| Thursday | Status, admin, sessions, XSS, CI checks (AC-06..AC-09, AC-15..AC-22); file bugs |
| Friday | Verify fixes, final run, lead the "break it" demo |

## Inputs and handoffs

- **From Principal Engineer:** threat model, access matrix, error contract.
- **From Backend Engineer:** test helpers, fixtures, log capture.
- **From Frontend Engineer:** UI states to verify.
- **To everyone:** short daily QA status — green / red / blocked.

## Done when

- [ ] AC-01..AC-24 are automated and green in CI.
- [ ] Test log with evidence is in the repo; every finding closed or explicitly accepted by Principal Engineer.
- [ ] The demo attack script runs without surprises.
