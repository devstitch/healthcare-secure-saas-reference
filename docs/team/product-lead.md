# Product Lead — Founder & Head of Delivery

**Owns:** product context · sensitive-data questions · data-classification requirements · client / DevStitch / vendor responsibility boundaries

## Mission

Make sure we are protecting the right data for the right reasons, and that responsibilities between the client, DevStitch and vendors are explicit.

## What I will do

- Write the [product context](../00-product-context.md): who uses SecureFlow, what they submit and why it is sensitive.
- Produce the [data-classification requirements](../01-data-classification.md) and answer the sensitive-data questions.
- Document [responsibility boundaries](../02-responsibility-matrix.md).
- Own the public-release decision and the business story in the demo.

## How I will do it (step by step)

1. **Run a 45-minute classification workshop** on Monday with Principal Engineer: walk through every field, assign a class and retention period.
2. **Challenge data minimisation** — for each sensitive field: do we need it, at what precision, for how long?
3. **Write the responsibility matrix** using real engagement scenarios (who grants prod access, who notifies on an incident).
4. **List applicable regulations** per industry variant (Healthcare, FinTech, SaaS) and what each would change in the design.
5. **Review masking and logging rules** with Backend Engineer and Frontend Engineer to confirm they match the classification.
6. **Prepare the demo narrative** and the README introduction.
7. **Run the [public-release checklist](../checklists/public-release.md)** with Principal Engineer before the repository is made public.

## Day by day

| Day | Focus |
|---|---|
| Monday | Product context, classification workshop, sensitive-data questions |
| Tuesday | Finalise classification; responsibility matrix v1 |
| Wednesday | Review masking and logging decisions; regulation notes |
| Thursday | README, demo narrative, public-release checklist |
| Friday | Open the demo; lead the retro and Week 2 priorities |

## Inputs and handoffs

- **To Principal Engineer:** classification and retention decisions that drive masking and encryption.
- **From QA Lead:** risk status for the go/no-go on publishing.

## Done when

- [ ] Docs 00–02 are merged and every data field has a class.
- [ ] Responsibility matrix reviewed by Principal Engineer.
- [ ] Public-release checklist signed off.
