# QA Test Log — Evidence

| AC | Date | Tester | Build / commit | Result | Evidence | Issue |
|---|---|---|---|---|---|---|
| AC-01 | | | | ☐ Pass ☐ Fail | | |
| AC-02 | | | | ☐ Pass ☐ Fail | | |
| AC-03 | | | | ☐ Pass ☐ Fail | | |

## Entry template

````markdown
### AC-XX — <title>
- Date / tester / commit:
- Request:
  ```http
  GET /api/cases/<id> HTTP/1.1
  Cookie: sf_session=<redacted>
  ```
- Response (status + relevant body, redacted):
- Expected:
- Actual:
- Audit event observed: yes / no — <action>
- Result: Pass / Fail
- Issue link:
````
