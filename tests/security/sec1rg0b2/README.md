# SEC.1RG.0B.2B — Company Data Protection (EXPAND Phase Tests)

Isolated PostgreSQL 17 contract verification suite (`E1`–`E16`, `E17a`–`E17c`) for the **EXPAND** migration:

`supabase/migrations/20261231142115_companies_public_projection_expand.sql`

Expected SHA-256: `269941f23454d7fd53a7b1945ec1abf006375ea732d310ecc2e9b51eceb81495`

## Phase Separation (EXPAND vs Future CONTRACT)

- **This suite (`E1`–`E16`, `E17a`–`E17c` — 19 cases) validates EXPAND ONLY:**
  - `E1`–`E4`: `public.public_companies` visibility & conditional `CASE WHEN` masking (verified PL profile, unverified company with active offer masked, unverified without active offer & blank-slug excluded, verified foreign company).
  - `E5`: Zero private columns (`user_id`, `plan`, `custom_active_pending_offer_limit`, `verification_method`, `presentation_path/mime/size/uploaded_at`, `updated_at`, `pkd_codes`, `location_postal_code`, `location_street`, `tax_id`, `registration_number`, `registered_address`) in `public.public_companies`.
  - `E6`: View immutability (`UPDATE` rejected) & exact ACLs (`SELECT`-only for `anon`/`authenticated`/`service_role`, zero `PUBLIC` or `Dxtm` leakage from `pg_default_acl`).
  - `E7`: `offers -> public_companies` active-offer join continuity.
  - `E8`: `check_company_tax_identifier_status` auth, `p_exclude_company_id` ownership check, and index-aligned NIP/`tax_id` normalization.
  - `E9`: `get_my_sent_inquiry_companies` contextual RFQ history scoping (`sender_id = auth.uid()`).
  - `E10`: `company_projects` and `company_project_images` public RLS via `is_company_verified(uuid)`.
  - `E11`: EXPAND backward compatibility (`companies_public_select` untouched) & `prevent_company_self_verification_trigger` preserved.
  - `E12`–`E16`, `E17a`–`E17c`: Migration execution (`-1`), `BEFORE/AFTER` scoped diff, idempotency, transaction `ROLLBACK`, `Guard 0` autocommit block, and `Guard 2` blocks for partial/foreign collision (`E17a`), tampered view definition with preserved marker (`E17b`), and tampered function definition with preserved marker (`E17c`).
- **Future CONTRACT phase (NOT in `supabase/migrations/` yet):**
  - Requires prior completion of: (1) EXPAND on STAGING, (2) application migration (`MIGRATE`), (3) **Storage CONTRACT blocker** (`storage.objects` policy `company_project_images_storage_public_select` owned by `supabase_storage_admin` updated via sanctioned Supabase Storage policy procedure to use `public.is_company_verified(cp.company_id)` and qualified `storage.objects.name`).
  - Will add dedicated CONTRACT tests (`C1`–`C6`) validating `anon` blocked on `public.companies`, non-owner `authenticated` returning 0 rows on `public.companies`, owner & admin preserving full CRUD, and `public_companies`/RPCs/projects continuing seamlessly.

## Prerequisite & Run Command (ONLY After Separate Approval)

1. Create dedicated empty database `sec1rg0b2_test` inside the existing local PG 17 Test Lab (`127.0.0.1:55433`, `system_identifier = 7725464297672578464`, `PGDATA = C:\pg_test_clusters\wolnemoce_pg17`), leaving `sec1rg0b1t_test` untouched:
   `CREATE DATABASE sec1rg0b2_test ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0;`
2. Run:

```powershell
pwsh -NoProfile -File .\tests\security\sec1rg0b2\run-tests.ps1 `
  -ExpectedHost 127.0.0.1 `
  -ExpectedPort 55433 `
  -ExpectedDatabase sec1rg0b2_test `
  -ExpectedSystemIdentifier 7725464297672578464 `
  -ExpectedDataDirectory "C:\pg_test_clusters\wolnemoce_pg17" `
  -PgBinDir "C:\Program Files\PostgreSQL\17\bin" `
  -User postgres `
  -PromptPassword
```
