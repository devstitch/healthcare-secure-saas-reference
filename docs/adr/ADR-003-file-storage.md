# ADR-003: Private object storage with signed URLs

- Status: Accepted — amended by [ADR-005](ADR-005-nextjs-fullstack-supabase.md) once approved (Supabase Storage replaces MinIO; controls unchanged)
- Date: Week 1, Wednesday
- Deciders: Principal Engineer, Backend Engineer, Frontend Engineer

## Context

Customers upload sensitive documents (IDs, bank statements, medical reports). Files must never be publicly reachable, guessable, or served in a way that lets malicious content execute in our origin.

## Decision

- Store files in a **private** S3-compatible bucket (MinIO locally) under random keys `cases/{caseId}/{uuid}`.
- Upload goes through the API, which checks authorization, size, count, extension and magic bytes, sanitises the name and records SHA-256.
- Download: the API checks authorization, then returns a signed URL valid ≤ 60 s with `Content-Disposition: attachment`; the browser fetches directly from storage.
- A `ScannerPort` interface gates downloads on `scanStatus = CLEAN` (stub in Week 1, ClamAV in Week 2).

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Stream files through the API | Full control, no URLs | API load; risk of serving untrusted content from our origin |
| Store files in the database | Simple backup | Bloats DB; poor fit for large binaries |
| Long-lived or public URLs | Simple | Leaked URL = permanent data leak |

## Security consequences

- A leaked URL is useful for ≤ 60 s; every issuance is audited.
- Storage credentials never reach the browser.
- Tests: AC-03, AC-08, AC-10, AC-11, AC-12.
