-- =============================================================================
-- SEC.1RG.0C — Isolated Local SQL/RLS Verification Suite for CONTRACT (C1–C11)
-- Target: LOCAL PostgreSQL 17.11 Test Lab ONLY (127.0.0.1:55433, sec1rg0b2_test)
--
-- Safety invariants (fail-closed):
--   - Runs ENTIRELY inside BEGIN ... ROLLBACK (ZERO persistent changes).
--   - Verifies exact local system_identifier = 7725464297672578464,
--     current_database() = 'sec1rg0b2_test', and PGDATA; rejects LIVE / STAGING.
--   - Reuses real tests/security/sec1rg0b2/fixture.sql (36-col public.companies,
--     real prevent_company_self_verification_trigger, real constraints/FKs) +
--     applies REAL EXPAND + REAL Storage Compatibility + REAL CONTRACT migrations.
--   - Zero CREATE/ALTER/DROP ROLE operations.
--
-- Run (interactive SCRAM password on local PG 17.11 Test Lab):
--   & 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h 127.0.0.1 -p 55433 `
--     -U postgres -d sec1rg0b2_test -v ON_ERROR_STOP=1 `
--     -f .\tests\security\sec1rg0c\verify_contract.sql
-- =============================================================================

\set ON_ERROR_STOP on
BEGIN;

-- 0. In-session fail-closed target identity guard
DO $guard$
DECLARE
  v_sysid text;
  v_db    text;
  v_dir   text;
BEGIN
  SELECT system_identifier::text INTO v_sysid FROM pg_catalog.pg_control_system();
  v_db  := current_database();
  v_dir := pg_catalog.lower(pg_catalog.replace(pg_catalog.rtrim(current_setting('data_directory'), '/\'), '\', '/'));

  IF v_sysid IN ('7632885393857617092', '7709920285411005668') THEN
    RAISE EXCEPTION 'BLOCKED: Refusing to run on LIVE or STAGING cluster (%).', v_sysid;
  END IF;

  IF v_sysid IS DISTINCT FROM '7725464297672578464'
     OR v_db IS DISTINCT FROM 'sec1rg0b2_test'
     OR v_dir IS DISTINCT FROM 'c:/pg_test_clusters/wolnemoce_pg17' THEN
    RAISE EXCEPTION 'BLOCKED: Unexpected target (sysid=%, db=%, data_directory=%).', v_sysid, v_db, v_dir;
  END IF;
END
$guard$;

-- 1. Load real 36-column baseline fixture (from sec1rg0b2, zero edits to sec1rg0b2)
\i tests/security/sec1rg0b2/fixture.sql

-- 2. Add real storage schema, helpers, bucket, and BEFORE storage policies
CREATE SCHEMA IF NOT EXISTS storage;
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS storage.buckets (
  id text PRIMARY KEY,
  name text NOT NULL,
  public boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL REFERENCES storage.buckets(id),
  name text NOT NULL
);

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated, service_role;
GRANT SELECT ON storage.objects TO anon;

CREATE OR REPLACE FUNCTION public.user_owns_company(target_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.companies WHERE id = target_company_id AND user_id = auth.uid());
$$;
GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.storage_project_company_id_from_path(object_name text)
RETURNS uuid LANGUAGE plpgsql STABLE SET search_path = 'public' AS $$
DECLARE path_parts text[];
BEGIN
  path_parts := string_to_array(object_name, '/');
  IF cardinality(path_parts) <> 5 THEN RETURN NULL; END IF;
  IF path_parts[1] <> 'companies' OR path_parts[3] <> 'projects' THEN RETURN NULL; END IF;
  IF path_parts[5] IS NULL OR btrim(path_parts[5]) = '' THEN RETURN NULL; END IF;
  RETURN path_parts[2]::uuid;
EXCEPTION WHEN invalid_text_representation THEN RETURN NULL;
END;
$$;
GRANT EXECUTE ON FUNCTION public.storage_project_company_id_from_path(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.storage_project_id_from_path(object_name text)
RETURNS uuid LANGUAGE plpgsql STABLE SET search_path = 'public' AS $$
DECLARE path_parts text[];
BEGIN
  path_parts := string_to_array(object_name, '/');
  IF cardinality(path_parts) <> 5 THEN RETURN NULL; END IF;
  IF path_parts[1] <> 'companies' OR path_parts[3] <> 'projects' THEN RETURN NULL; END IF;
  IF path_parts[5] IS NULL OR btrim(path_parts[5]) = '' THEN RETURN NULL; END IF;
  RETURN path_parts[4]::uuid;
EXCEPTION WHEN invalid_text_representation THEN RETURN NULL;
END;
$$;
GRANT EXECUTE ON FUNCTION public.storage_project_id_from_path(text) TO anon, authenticated, service_role;

INSERT INTO storage.buckets (id, name, public)
VALUES ('company-project-images', 'company-project-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS company_project_images_storage_owner_insert ON storage.objects;
CREATE POLICY company_project_images_storage_owner_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'company-project-images'::text
    AND (public.is_admin() OR public.user_owns_company(public.storage_project_company_id_from_path(name)))
    AND EXISTS (
      SELECT 1 FROM public.company_projects cp
      WHERE cp.id = public.storage_project_id_from_path(storage.objects.name)
        AND cp.company_id = public.storage_project_company_id_from_path(storage.objects.name)
    )
  );

DROP POLICY IF EXISTS company_project_images_storage_owner_update ON storage.objects;
CREATE POLICY company_project_images_storage_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'company-project-images'::text
    AND (public.is_admin() OR public.user_owns_company(public.storage_project_company_id_from_path(name)))
    AND EXISTS (
      SELECT 1 FROM public.company_projects cp
      WHERE cp.id = public.storage_project_id_from_path(storage.objects.name)
        AND cp.company_id = public.storage_project_company_id_from_path(storage.objects.name)
    )
  )
  WITH CHECK (
    bucket_id = 'company-project-images'::text
    AND (public.is_admin() OR public.user_owns_company(public.storage_project_company_id_from_path(name)))
    AND EXISTS (
      SELECT 1 FROM public.company_projects cp
      WHERE cp.id = public.storage_project_id_from_path(storage.objects.name)
        AND cp.company_id = public.storage_project_company_id_from_path(storage.objects.name)
    )
  );

DROP POLICY IF EXISTS company_project_images_storage_owner_delete ON storage.objects;
CREATE POLICY company_project_images_storage_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'company-project-images'::text
    AND (public.is_admin() OR public.user_owns_company(public.storage_project_company_id_from_path(name)))
    AND EXISTS (
      SELECT 1 FROM public.company_projects cp
      WHERE cp.id = public.storage_project_id_from_path(storage.objects.name)
        AND cp.company_id = public.storage_project_company_id_from_path(storage.objects.name)
    )
  );

DROP POLICY IF EXISTS company_project_images_storage_public_select ON storage.objects;
CREATE POLICY company_project_images_storage_public_select ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'company-project-images'::text
    AND EXISTS (
      SELECT 1
      FROM public.company_projects cp
      JOIN public.companies c ON c.id = cp.company_id
      WHERE cp.id = public.storage_project_id_from_path(c.name)
        AND cp.company_id = public.storage_project_company_id_from_path(c.name)
        AND cp.status = 'published'::text
        AND c.is_verified = true
    )
  );

DELETE FROM storage.objects WHERE bucket_id = 'company-project-images';
INSERT INTO storage.objects (bucket_id, name) VALUES
  ('company-project-images', 'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/projects/dddddddd-dddd-4ddd-8ddd-ddddddddddd1/1.jpg'),
  ('company-project-images', 'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/projects/dddddddd-dddd-4ddd-8ddd-ddddddddddd2/draft.jpg'),
  ('company-project-images', 'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2/projects/dddddddd-dddd-4ddd-8ddd-ddddddddddd3/unv.jpg');

-- 3. Apply REAL EXPAND + REAL Storage Compatibility migrations
\i supabase/migrations/20261231142115_companies_public_projection_expand.sql
\i supabase/migrations/20261231160829_decouple_project_image_storage_policy_from_companies.sql

-- Savepoint before CONTRACT to verify rollback & Guard 2 later
SAVEPOINT sp_before_contract;

-- 4. Apply REAL CONTRACT migration (first execution)
\i supabase/migrations/20261231165656_restrict_companies_public_select_contract.sql

-- 5. C11a: Idempotency (second execution of CONTRACT migration)
\i supabase/migrations/20261231165656_restrict_companies_public_select_contract.sql

-- -----------------------------------------------------------------------------
-- C1: anon — zero direct SELECT on public.companies (table & single columns)
-- -----------------------------------------------------------------------------
SET LOCAL ROLE anon;
DO $c1$
DECLARE
  v_dummy text;
  v_col_cnt integer;
BEGIN
  BEGIN
    SELECT id::text INTO v_dummy FROM public.companies LIMIT 1;
    RAISE EXCEPTION 'FAIL C1: anon SELECT id on public.companies was allowed.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT name INTO v_dummy FROM public.companies LIMIT 1;
    RAISE EXCEPTION 'FAIL C1: anon SELECT name on public.companies was allowed.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT user_id::text INTO v_dummy FROM public.companies LIMIT 1;
    RAISE EXCEPTION 'FAIL C1: anon SELECT user_id on public.companies was allowed.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  SELECT count(*) INTO v_col_cnt
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.companies'::regclass
    AND a.attnum > 0 AND NOT a.attisdropped
    AND pg_catalog.has_column_privilege('anon', 'public.companies', a.attname, 'SELECT');

  IF v_col_cnt IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'FAIL C1: anon still has column SELECT on % columns.', v_col_cnt;
  END IF;

  RAISE NOTICE 'PASS C1: anon blocked on table and all 36 single columns of public.companies (42501).';
END
$c1$;

-- -----------------------------------------------------------------------------
-- C2 & C10: anon — public.public_companies works & masks private/unverified data
-- -----------------------------------------------------------------------------
DO $c2_c10$
DECLARE
  v_cnt integer;
  v_c1_nip text;
  v_c2_nip text;
  v_c2_pdf text;
  v_col_cnt integer;
  v_priv_col_cnt integer;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.public_companies;
  IF v_cnt IS DISTINCT FROM 3 THEN
    RAISE EXCEPTION 'FAIL C2: expected 3 visible companies (C1,C2,C5), got %.', v_cnt;
  END IF;

  SELECT nip INTO v_c1_nip FROM public.public_companies WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  SELECT nip, presentation_file_name INTO v_c2_nip, v_c2_pdf FROM public.public_companies WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';

  IF v_c1_nip IS DISTINCT FROM '5260250995' OR v_c2_nip IS NOT NULL OR v_c2_pdf IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL C2/C10: masking mismatch (c1_nip=%, c2_nip=%, c2_pdf=%).', v_c1_nip, v_c2_nip, v_c2_pdf;
  END IF;

  SELECT count(*),
         count(*) FILTER (WHERE a.attname IN (
           'user_id','plan','custom_active_pending_offer_limit','verification_method',
           'presentation_path','presentation_mime_type','presentation_size_bytes','presentation_uploaded_at',
           'updated_at','pkd_codes','location_postal_code','location_street',
           'tax_id','registration_number','registered_address'
         ))
  INTO v_col_cnt, v_priv_col_cnt
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.public_companies'::regclass AND a.attnum > 0 AND NOT a.attisdropped;

  IF v_col_cnt IS DISTINCT FROM 21 OR v_priv_col_cnt IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'FAIL C10: public_companies column check failed (cols=%, priv=%).', v_col_cnt, v_priv_col_cnt;
  END IF;

  RAISE NOTICE 'PASS C2 & C10: anon reads 21-col public_companies with exact visibility and 0 private columns.';
END
$c2_c10$;

-- -----------------------------------------------------------------------------
-- C9: anon — public offers->public_companies, projects, project_images, storage
-- -----------------------------------------------------------------------------
DO $c9$
DECLARE
  v_off_cnt integer;
  v_proj_cnt integer;
  v_img_cnt integer;
  v_sto_cnt integer;
BEGIN
  SELECT count(*) INTO v_off_cnt
  FROM public.offers o
  JOIN public.public_companies pc ON pc.id = o.company_id
  WHERE o.status = 'active'::public.offer_status;

  SELECT count(*) INTO v_proj_cnt FROM public.company_projects;
  SELECT count(*) INTO v_img_cnt  FROM public.company_project_images;
  SELECT count(*) INTO v_sto_cnt  FROM storage.objects;

  IF v_off_cnt IS DISTINCT FROM 2
     OR v_proj_cnt IS DISTINCT FROM 1
     OR v_img_cnt IS DISTINCT FROM 1
     OR v_sto_cnt IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'FAIL C9: expected offers=2, projects=1, images=1, storage=1; got %, %, %, %.',
      v_off_cnt, v_proj_cnt, v_img_cnt, v_sto_cnt;
  END IF;

  RAISE NOTICE 'PASS C9: offers->public_companies (2), company_projects (1), images (1), storage.objects (1) work after CONTRACT.';
END
$c9$;
RESET ROLE;

-- -----------------------------------------------------------------------------
-- C8: RPC duplicate checks & exact sent RFQ company ID set after CONTRACT
--     (run before C5 so C1 remains verified and verified-slug check is exact)
-- -----------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
DO $c8$
DECLARE
  v_st_other text;
  v_st_own   text;
  v_st_avail text;
  v_st_de    text;
  v_rfq_ids  uuid[];
  v_c1_slug  text;
  v_c3_slug  text;
BEGIN
  v_st_other := public.check_company_tax_identifier_status('PL', '5260250995', NULL, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2');
  v_st_own   := public.check_company_tax_identifier_status('PL', '1234563218', NULL, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2');
  v_st_avail := public.check_company_tax_identifier_status('PL', '9999999999', NULL, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2');
  v_st_de    := public.check_company_tax_identifier_status('DE', NULL, ' de123456789 ', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2');

  IF v_st_other IS DISTINCT FROM 'registered_by_other'
     OR v_st_own IS DISTINCT FROM 'available'
     OR v_st_avail IS DISTINCT FROM 'available'
     OR v_st_de IS DISTINCT FROM 'registered_by_other' THEN
    RAISE EXCEPTION 'FAIL C8 (dup RPC): other=%, own=%, avail=%, de=%.', v_st_other, v_st_own, v_st_avail, v_st_de;
  END IF;

  BEGIN
    PERFORM public.check_company_tax_identifier_status('PL', '5260250995', NULL, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1');
    RAISE EXCEPTION 'FAIL C8: foreign p_exclude_company_id was not blocked.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- User B sent inquiries to C1 and C3 only; requesting C1, C2, C3, C5 must return EXACTLY [C1, C3]
  SELECT
    pg_catalog.array_agg(id ORDER BY id),
    min(CASE WHEN id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid THEN slug END),
    min(CASE WHEN id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'::uuid THEN COALESCE(slug, '<NULL>') END)
  INTO v_rfq_ids, v_c1_slug, v_c3_slug
  FROM public.get_my_sent_inquiry_companies(ARRAY[
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5'::uuid
  ]);

  IF v_rfq_ids IS DISTINCT FROM ARRAY[
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid,
       'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'::uuid
     ]
     OR v_c1_slug IS DISTINCT FROM 'cnc-verified-pl'
     OR v_c3_slug IS DISTINCT FROM '<NULL>' THEN
    RAISE EXCEPTION 'FAIL C8 (RFQ RPC): expected exact IDs [C1,C3] (c1_slug=cnc-verified-pl, c3_slug=<NULL>), got ids=%, c1_slug=%, c3_slug=%.',
      v_rfq_ids, v_c1_slug, v_c3_slug;
  END IF;

  RAISE NOTICE 'PASS C8: check_company_tax_identifier_status & get_my_sent_inquiry_companies return exact expected IDs/slugs after CONTRACT.';
END
$c8$;

-- -----------------------------------------------------------------------------
-- C3, C4, C5, C6: authenticated owner isolation, own CRUD, cross-write block
-- -----------------------------------------------------------------------------
SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

DO $c3_c6$
DECLARE
  v_cnt integer;
  v_own_id uuid;
  v_own_plan text;
  v_other_cnt integer;
  v_upd_cnt integer;
  v_del_cnt integer;
  v_new_ver boolean;
  v_new_plan text;
BEGIN
  -- C3: Own company SELECT works (including private fields for owner)
  SELECT count(*), min(id::text)::uuid, min(plan)
  INTO v_cnt, v_own_id, v_own_plan
  FROM public.companies;

  IF v_cnt IS DISTINCT FROM 1
     OR v_own_id IS DISTINCT FROM 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid
     OR v_own_plan IS DISTINCT FROM 'pro' THEN
    RAISE EXCEPTION 'FAIL C3: owner should see only own C1 (cnt=%, id=%, plan=%).', v_cnt, v_own_id, v_own_plan;
  END IF;

  -- C4: Other companies blocked (0 rows)
  SELECT count(*) INTO v_other_cnt
  FROM public.companies
  WHERE id <> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

  IF v_other_cnt IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'FAIL C4: authenticated saw % other company rows.', v_other_cnt;
  END IF;

  -- C5: Own profile UPDATE + own INSERT/DELETE work + trigger prevents self-escalation
  DECLARE
    v_before public.companies%ROWTYPE;
    v_after public.companies%ROWTYPE;
BEGIN
    SELECT * INTO STRICT v_before
    FROM public.companies
    WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

    -- Unauthorized plan change must be rejected.
    BEGIN
        UPDATE public.companies
        SET plan = 'enterprise'
        WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

        RAISE EXCEPTION 'FAIL C5: unauthorized plan change allowed.';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM IS DISTINCT FROM
            'COMPANY_PLAN_CHANGE_FORBIDDEN: Only admin can change company plan.'
        THEN
            RAISE;
        END IF;
    END;

    SELECT * INTO STRICT v_after
    FROM public.companies
    WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

    IF to_jsonb(v_after) IS DISTINCT FROM to_jsonb(v_before) THEN
        RAISE EXCEPTION 'FAIL C5: rejected update changed company data.';
    END IF;

    RAISE NOTICE 'PASS C5a: unauthorized plan change rejected.';

    -- Authorized profile update must succeed.
    UPDATE public.companies
    SET description = 'Updated by owner after CONTRACT'
    WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
    RETURNING is_verified, plan INTO v_new_ver, v_new_plan;

    GET DIAGNOSTICS v_upd_cnt = ROW_COUNT;

    IF v_upd_cnt IS DISTINCT FROM 1
       OR v_new_plan IS DISTINCT FROM v_before.plan::text
       OR (
           v_before.is_verified IS DISTINCT FROM true
           AND v_new_ver IS DISTINCT FROM v_before.is_verified
       )
       OR NOT EXISTS (
           SELECT 1
           FROM public.companies
           WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
             AND description = 'Updated by owner after CONTRACT'
       )
    THEN
        RAISE EXCEPTION 'FAIL C5: authorized profile update mismatch.';
    END IF;

    RAISE NOTICE 'PASS C5b: authorized profile update succeeded. Verification before=%, after=%.',
        v_before.is_verified, v_new_ver;
END;
INSERT INTO public.companies (id, user_id, name, country_code)
  VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8', '11111111-1111-4111-8111-111111111111', 'Own Temp Company', 'PL');
  DELETE FROM public.companies WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8';
  GET DIAGNOSTICS v_del_cnt = ROW_COUNT;
  IF v_del_cnt IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'FAIL C5: own INSERT/DELETE affected % rows.', v_del_cnt;
  END IF;

  -- C6: Cross-company UPDATE/DELETE affect 0 rows; cross-owner INSERT raises 42501
  UPDATE public.companies SET name = 'HIJACKED' WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  GET DIAGNOSTICS v_upd_cnt = ROW_COUNT;
  DELETE FROM public.companies WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  GET DIAGNOSTICS v_del_cnt = ROW_COUNT;
  IF v_upd_cnt IS DISTINCT FROM 0 OR v_del_cnt IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'FAIL C6: cross-company UPDATE/DELETE affected rows (upd=%, del=%).', v_upd_cnt, v_del_cnt;
  END IF;

  BEGIN
    INSERT INTO public.companies (id, user_id, name, country_code)
    VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9', '22222222-2222-4222-8222-222222222222', 'Spoofed', 'PL');
    RAISE EXCEPTION 'FAIL C6: cross-owner INSERT was allowed.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  RAISE NOTICE 'PASS C3–C6: owner SELECT/INSERT/UPDATE/DELETE + trigger work; other-company access blocked.';
END
$c3_c6$;

-- -----------------------------------------------------------------------------
-- C7: admin — retains full SELECT/UPDATE on public.companies
-- -----------------------------------------------------------------------------
SELECT set_config('request.jwt.claim.sub', '99999999-9999-4999-8999-999999999999', true);
DO $c7$
DECLARE
  v_cnt integer;
  v_upd integer;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.companies;
  IF v_cnt IS DISTINCT FROM 5 THEN
    RAISE EXCEPTION 'FAIL C7: admin expected 5 companies, got %.', v_cnt;
  END IF;

  UPDATE public.companies
  SET description = 'Admin moderation update'
  WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  GET DIAGNOSTICS v_upd = ROW_COUNT;
  IF v_upd IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'FAIL C7: admin UPDATE affected % rows.', v_upd;
  END IF;

  RAISE NOTICE 'PASS C7: admin retains full SELECT (5/5) and UPDATE on public.companies.';
END
$c7$;
RESET ROLE;

-- -----------------------------------------------------------------------------
-- C11b: Rollback restoration
-- -----------------------------------------------------------------------------
ROLLBACK TO SAVEPOINT sp_before_contract;
DO $c11_rb$
DECLARE v_has_pub boolean; v_has_own boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='companies' AND policyname='companies_public_select'),
         EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='companies' AND policyname='companies_owner_select')
  INTO v_has_pub, v_has_own;
  IF v_has_pub IS DISTINCT FROM true
     OR v_has_own IS DISTINCT FROM false
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'SELECT') IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'FAIL C11b: rollback did not restore BEFORE state.';
  END IF;
  RAISE NOTICE 'PASS C11b: rollback restored exact BEFORE state (companies_public_select + anon SELECT).';
END
$c11_rb$;

-- -----------------------------------------------------------------------------
-- C11c-1: Guard 2 rejects unexpected rogue policy with exact P0001 + SEC1RG0C_GUARD_FAIL
-- -----------------------------------------------------------------------------
SAVEPOINT sp_before_c11c_rogue;
CREATE POLICY "unexpected_rogue_select" ON public.companies FOR SELECT TO anon USING (true);
SAVEPOINT sp_before_c11c_rogue_run;
\set ON_ERROR_STOP off
\i supabase/migrations/20261231165656_restrict_companies_public_select_contract.sql
\set c11c1_code :SQLSTATE
ROLLBACK TO SAVEPOINT sp_before_c11c_rogue_run;
\set ON_ERROR_STOP on
SELECT
  set_config('sec1rg0c.c11c1_code', :'c11c1_code', true),
  set_config('sec1rg0c.c11c1_msg',  :'LAST_ERROR_MESSAGE', true);
DO $c11c_rogue$
DECLARE
  v_code text := current_setting('sec1rg0c.c11c1_code', true);
  v_msg  text := current_setting('sec1rg0c.c11c1_msg', true);
BEGIN
  IF v_code IS DISTINCT FROM 'P0001'
     OR COALESCE(v_msg, '') NOT LIKE '%SEC1RG0C_GUARD_FAIL: Unexpected policies present on public.companies%' THEN
    RAISE EXCEPTION 'FAIL C11c-1 (rogue policy): expected P0001 SEC1RG0C_GUARD_FAIL Unexpected policies, got code=%, msg=%', v_code, v_msg;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='companies' AND policyname='companies_public_select') THEN
    RAISE EXCEPTION 'FAIL C11c-1: BEFORE state was modified despite Guard 2 failure.';
  END IF;
  RAISE NOTICE 'PASS C11c-1: Guard 2 rejected unexpected rogue policy with exact P0001 (%).', v_msg;
END
$c11c_rogue$;
ROLLBACK TO SAVEPOINT sp_before_c11c_rogue;

-- -----------------------------------------------------------------------------
-- C11c-2: Guard 2 rejects tampered owner policy widened with OR true
-- -----------------------------------------------------------------------------
SAVEPOINT sp_before_c11c_ortrue;
DROP POLICY "companies_owner_update" ON public.companies;
CREATE POLICY "companies_owner_update" ON public.companies
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR true)
  WITH CHECK (auth.uid() = user_id OR true);
SAVEPOINT sp_before_c11c_ortrue_run;
\set ON_ERROR_STOP off
\i supabase/migrations/20261231165656_restrict_companies_public_select_contract.sql
\set c11c2_code :SQLSTATE
ROLLBACK TO SAVEPOINT sp_before_c11c_ortrue_run;
\set ON_ERROR_STOP on
SELECT
  set_config('sec1rg0c.c11c2_code', :'c11c2_code', true),
  set_config('sec1rg0c.c11c2_msg',  :'LAST_ERROR_MESSAGE', true);
DO $c11c_ortrue$
DECLARE
  v_code text := current_setting('sec1rg0c.c11c2_code', true);
  v_msg  text := current_setting('sec1rg0c.c11c2_msg', true);
BEGIN
  IF v_code IS DISTINCT FROM 'P0001'
     OR COALESCE(v_msg, '') NOT LIKE '%SEC1RG0C_GUARD_FAIL: Expected 4 exact preserved owner/admin policies on public.companies%' THEN
    RAISE EXCEPTION 'FAIL C11c-2 (OR true tamper): expected P0001 SEC1RG0C_GUARD_FAIL Expected 4 exact preserved owner/admin policies, got code=%, msg=%', v_code, v_msg;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='companies' AND policyname='companies_public_select') THEN
    RAISE EXCEPTION 'FAIL C11c-2: BEFORE state was modified despite Guard 2 failure.';
  END IF;
  RAISE NOTICE 'PASS C11c-2: Guard 2 rejected widened owner policy (OR true) with exact P0001 (%).', v_msg;
END
$c11c_ortrue$;
ROLLBACK TO SAVEPOINT sp_before_c11c_ortrue;

ROLLBACK;
