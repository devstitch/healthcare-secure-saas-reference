# QA Test Log — Evidence

**Owner:** QA Lead · One entry per manual check. Attach screenshots under `docs/qa/evidence/` using **synthetic data only**.

| AC | Date | Tester | Build / commit | Result | Evidence | Issue |
|---|---|---|---|---|---|---|
| AC-01 | | | | ☐ Pass ☐ Fail | | |
| AC-02 | | | | ☐ Pass ☐ Fail | | |
| AC-03 | | | | ☐ Pass ☐ Fail | | |

## Entry template

```markdown
### AC-XX — <title>
- Date / tester / commit:
- Request:
  ```http
  GET /api/cases/<id> HTTP/1.1
  Cookie: sb-<ref>-auth-token=<redacted>
  ```
- Response (status + relevant body, redacted):
- Expected:
- Actual:
- Audit event observed: yes / no — <action>
- Result: Pass / Fail
- Issue link:
```
