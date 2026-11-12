# Team Playbooks

| Person | Role | Owns | Playbook |
|---|---|---|---|
| Product Lead | Founder & Head of Delivery | Product context, classification, responsibility boundaries | [product-lead.md](product-lead.md) |
| Principal Engineer | Principal Product Engineer | Architecture, data flow, trust boundaries, access control, security approach, final review | [principal-engineer.md](principal-engineer.md) |
| Backend Engineer | Senior Full-Stack Product Engineer | Backend: authz, isolation, validation, audit, logging, secrets, CI | [backend-engineer.md](backend-engineer.md) |
| Frontend Engineer | Frontend Product Engineer / UI/UX | Permission-aware UI, sessions, document UX, masking, no client leakage | [frontend-engineer.md](frontend-engineer.md) |
| QA Lead | Product Delivery Manager & QA Lead | Acceptance criteria and adversarial testing | [qa-lead.md](qa-lead.md) |

## How the work connects

```mermaid
flowchart LR
  S["Product Lead<br/>classification + context"] --> A["Principal Engineer<br/>architecture spec"]
  A --> J["Backend Engineer<br/>backend API + CI"]
  A --> H["Frontend Engineer<br/>frontend"]
  A --> Q["QA Lead<br/>acceptance criteria + attack tests"]
  J --> H
  J --> Q
  H --> Q
  Q -- findings --> J
  Q -- findings --> H
  Q -- risk status --> S
```

Everyone also writes `docs/learning-notes/<name>.md` (template in [../learning-notes/README.md](../learning-notes/README.md)).
