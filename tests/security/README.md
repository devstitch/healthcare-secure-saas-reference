# Security attack suite

Automated acceptance criteria from [docs/07-security-acceptance-criteria.md](../../docs/07-security-acceptance-criteria.md).

Run: `npm run test:security`

| AC | Attack | Test file |
|---|---|---|
| AC-01 | Customer A GET B's case | `idor.cases.test.ts` |
| AC-02 | Customer A list isolation | `idor.cases.test.ts` |
| AC-03 | Customer A download B's document | `idor.documents.test.ts` |
| AC-04 | Team T2 opens T1's assigned case | `idor.cases.test.ts` |
| AC-05 | Mass assignment via PATCH | `mass-assignment.test.ts` |
| AC-06 | Illegal status transition | `status-abuse.test.ts` |
| AC-07 | Team self-assign | `privilege-escalation.test.ts` |
| AC-08 | Admin download without break-glass | `privilege-escalation.test.ts` |
| AC-09 | Admin self role-change / audit mutate | `privilege-escalation.test.ts` |
| AC-10 | Expired / short-lived signed URL | `files.test.ts` |
| AC-11 | Upload abuse (exe, size, count, SVG) | `upload-abuse.test.ts` |
| AC-12 | Path-traversal filename | `upload-abuse.test.ts` |
| AC-13 | Log canary leakage | `log-leakage.test.ts` |
| AC-14 | Error contract leakage | `error-leakage.test.ts` |
| AC-15 | Session after logout/expiry | `session.test.ts` |
| AC-16 | Login rate limit | `session.test.ts` |
| AC-17 | Bundle leak | UI workstream (`bundle-leak` / `check:bundle`) |
| AC-18 | Stored XSS | UI workstream (Playwright) |
| AC-19 | Secret in PR | CI evidence (`docs/qa/ci-evidence.md`) |
| AC-20 | Vulnerable dependency | CI evidence (`docs/qa/ci-evidence.md`) |
| AC-21 | Deactivated session | `session.test.ts` |
| AC-22 | Reveal reason required | `reveal.test.ts` |
