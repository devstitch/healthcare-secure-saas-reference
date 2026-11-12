# Checklist — Secure File Upload & Download

## Upload
- [ ] Authenticated and authorised for the target resource (owner, editable status)
- [ ] Size limit enforced server-side; file-count limit enforced
- [ ] Extension allowlist **and** magic-byte check; client `Content-Type` ignored
- [ ] SVG, HTML and other active content rejected (or sanitised and never rendered inline)
- [ ] Original filename sanitised, stored separately, never used as path or key
- [ ] Random storage key; private Supabase Storage bucket; no `storage.objects` policies for `anon`/`authenticated` (only the server's service client can upload, list or sign)
- [ ] Hash (SHA-256) recorded
- [ ] Malware scan step (or stub) gates availability
- [ ] Audit upload accepted / rejected with reason code only

## Download
- [ ] Authorization checked against the parent resource on every request
- [ ] Short-lived signed URL (≤ 60 s), `Content-Disposition: attachment`
- [ ] URL never logged, stored or displayed
- [ ] Never served from the application origin
- [ ] Audit every URL issuance

## Tests
- [ ] Other user's document → 404 (AC-03)
- [ ] Expired URL → denied (AC-10)
- [ ] Renamed executable, oversized file, too many files, SVG with script → rejected (AC-11)
- [ ] Path traversal filename → stored safely (AC-12)
