# SEC.1RG.0B.1T — Service Requests Isolated Runtime Verification

Isolated PostgreSQL 17 runtime test suite (`T1`–`T20`, including `T1b`, `T7a`–`T7b`, `T8a`–`T8f`, `T9a`–`T9b`, `T20a`–`T20b`) for migration:

`supabase/migrations/20261230225832_harden_service_requests_insert_auth.sql`

Expected SHA-256: `395ed962aa57ea7f4ba0f85ddc3efc8faec8209eaff3e50c55624bbf348ad1b3`

## Files

- `preflight.sql` — READ ONLY metadata & aggregate row-count inspection (`P1`–`P10`, with fixed `ORDER BY p.oid::regprocedure::text` in `P7`).
- `fixture.sql` — 100% synthetic PostgreSQL 17 fixture replicating `anon`, `authenticated`, `service_role` (with exact `BYPASSRLS` flags), `auth.uid()`/`auth.jwt()`, `public.profiles`, `public.companies`, `public.service_requests` (12 columns, defaults, constraints, trigger, 3 policies, exact pre-migration ACLs), `public.is_admin()`, `public.user_owns_company(uuid)`, and synthetic users A/B/admin + companies A/B.
- `runtime_tests.sql` — Complete executable SQL harness (`sec1rg0b1t_harness`) implementing full normalized metadata snapshots, `T14` strict scoped-diff check, `T16`/`T17`/`T18`–`T20` exact equality assertions, full `T1`–`T13` (+ empty `auth.uid()`) authorization suite with exception handling across all cases (`T1`–`T13`), strict `T12` `updated_at` trigger proof (`updated_after > updated_before` and `= tx now()`), rollback-safe diagnostic preservation, and structured JSON export (`export_test_results_json()`).
- `run-tests.ps1` — Fail-closed PowerShell runner requiring independently approved target identity (`-ExpectedHost 127.0.0.1`, `-ExpectedPort`, `-ExpectedDatabase`, `-ExpectedSystemIdentifier`, `-ExpectedDataDirectory`), blocking LIVE (`7632885393857617092`) and STAGING (`7709920285411005668`), enforcing an in-session identity & no-`trust` guard on every `psql` invocation (closing TOCTOU), rejecting `\connect`/shell meta-commands, enforcing `PGCLIENTENCODING=UTF8` and UTF-8 without BOM, checking every `ExitCode` (including setup and cleanup/`finally`), and validating full expected test-ID completeness from JSON results.

## How to Run (ONLY After Explicit Approval & Target Identity Confirmation)

```powershell
pwsh -NoProfile -File .\tests\security\sec1rg0b1t\run-tests.ps1 `
  -ExpectedHost 127.0.0.1 `
  -ExpectedPort <APPROVED_PG17_PORT> `
  -ExpectedDatabase <DEDICATED_SYNTHETIC_DB> `
  -ExpectedSystemIdentifier <APPROVED_LOCAL_SYSTEM_IDENTIFIER> `
  -ExpectedDataDirectory "<APPROVED_LOCAL_DATA_DIR>" `
  -PromptPassword
```

## Known Simulation Limitations vs Real PostgREST

1. PostgREST translates HTTP `Authorization: Bearer <jwt>` into `SET LOCAL ROLE` + `request.jwt.claims` / `request.jwt.claim.*` via the `authenticator` role; the synthetic harness sets `SET LOCAL ROLE` and `request.jwt.claims` / `request.jwt.claim.sub` / `request.jwt.claim.role` directly from `postgres`.
2. PostgREST schema-cache behavior, HTTP status mapping (`401`/`403`), and `Prefer: return=minimal` vs `return=representation` are not exercised at the HTTP layer; however, `T2` uses `RETURNING` to verify both `INSERT` and `SELECT` work together when representation is requested.
3. `fixture.sql` models `public.profiles`, `public.companies`, and `public.service_requests` (not all 49 project tables), which is sufficient for `service_requests` RLS/ACL verification while excluding unrelated tables.
