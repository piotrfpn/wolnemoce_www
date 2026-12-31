-- =============================================================================
-- Migration: 20261231160829_decouple_project_image_storage_policy_from_companies.sql
-- Sprint:    SEC.1RG.0B.3 — Storage Compatibility (pre-CONTRACT blocker removal)
-- Target:    storage.objects policy "company_project_images_storage_public_select"
--
-- Summary:
--   1. Removes the last direct RLS dependency on public.companies outside
--      public.companies itself by replacing JOIN public.companies with
--      public.is_company_verified(cp.company_id) (SECURITY DEFINER, EXPAND).
--   2. Fixes the path-parsing bug where c.name (company name) was passed to
--      storage_project_id_from_path / storage_project_company_id_from_path
--      instead of storage.objects.name.
--   3. Preserves bucket restriction ('company-project-images'), publication
--      check (cp.status = 'published'), verification check, target roles
--      (anon, authenticated), RLS state, bucket public/private setting, and
--      all other Storage policies untouched.
--
-- Execution model:
--   Uses top-level DROP POLICY / CREATE POLICY on storage.objects without
--   ALTER TABLE or SET ROLE supabase_storage_admin. Officially supported on
--   Supabase hosted PostgreSQL via supautils.policy_grants for role postgres.
--   Must run inside a single explicit transaction (e.g. supabase migration up
--   or psql -1 -v ON_ERROR_STOP=1).
-- =============================================================================

DO $preflight$
DECLARE
  v_rls_enabled            boolean;
  v_bucket_exists          boolean;
  v_icv_ok                 boolean;
  v_policy_exists          boolean;
  v_policy_cmd             text;
  v_policy_permissive      text;
  v_policy_roles           text[];
  v_policy_qual            text;
  v_sibling_cnt            integer;
  v_is_known_before        boolean;
  v_is_expected_after      boolean;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Guard 0: Require explicit transaction + defensive timeouts
  -- ---------------------------------------------------------------------------
  SET LOCAL lock_timeout = '5s';
  SET LOCAL statement_timeout = '30s';

  IF pg_catalog.current_setting('lock_timeout') <> '5s' THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: Migration must execute inside an explicit transaction (SET LOCAL lock_timeout did not persist).';
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 1: Verify required objects, bucket, RLS, and helper functions
  -- ---------------------------------------------------------------------------
  SELECT c.relrowsecurity
  INTO v_rls_enabled
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects'
    AND c.relkind = 'r';

  IF v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: storage.objects missing or does not have RLS enabled (relrowsecurity=%).',
      v_rls_enabled;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM storage.buckets b
    WHERE b.id = 'company-project-images'
  )
  INTO v_bucket_exists;

  IF NOT v_bucket_exists THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: Required Storage bucket company-project-images does not exist.';
  END IF;

  IF pg_catalog.to_regclass('public.company_projects') IS NULL THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: Required table public.company_projects does not exist.';
  END IF;

  IF pg_catalog.to_regprocedure('public.storage_project_id_from_path(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.storage_project_company_id_from_path(text)') IS NULL THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: Required path helper functions storage_project_id_from_path(text) / storage_project_company_id_from_path(text) are missing.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = pg_catalog.to_regprocedure('public.is_company_verified(uuid)')
      AND p.prosecdef = true
      AND p.provolatile = 's'
      AND pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')
  )
  INTO v_icv_ok;

  IF NOT v_icv_ok THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: Prerequisite EXPAND helper public.is_company_verified(uuid) is missing, not SECURITY DEFINER STABLE, or lacks EXECUTE for anon/authenticated.';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_sibling_cnt
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
    AND p.policyname IN (
      'company_project_images_storage_owner_insert',
      'company_project_images_storage_owner_update',
      'company_project_images_storage_owner_delete'
    );

  IF v_sibling_cnt <> 3 THEN
    RAISE EXCEPTION
      'SEC1RG0B3_GUARD_FAIL: Expected 3 sibling owner policies for company-project-images on storage.objects, found %.',
      v_sibling_cnt;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 2: Verify target policy matches known BEFORE or expected AFTER state
  --          (fail-closed against overwriting an unexpected foreign policy)
  -- ---------------------------------------------------------------------------
  SELECT
    true,
    p.cmd,
    p.permissive,
    ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1),
    p.qual
  INTO
    v_policy_exists,
    v_policy_cmd,
    v_policy_permissive,
    v_policy_roles,
    v_policy_qual
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
    AND p.policyname = 'company_project_images_storage_public_select';

  IF COALESCE(v_policy_exists, false) THEN
    v_is_known_before :=
      v_policy_cmd = 'SELECT'
      AND v_policy_permissive = 'PERMISSIVE'
      AND v_policy_roles = ARRAY['anon', 'authenticated']::text[]
      AND COALESCE(v_policy_qual, '') LIKE '%company-project-images%'
      AND COALESCE(v_policy_qual, '') ~ '\mcompanies\M'
      AND COALESCE(v_policy_qual, '') LIKE '%storage_project_id_from_path(c.name)%';

    v_is_expected_after :=
      v_policy_cmd = 'SELECT'
      AND v_policy_permissive = 'PERMISSIVE'
      AND v_policy_roles = ARRAY['anon', 'authenticated']::text[]
      AND COALESCE(v_policy_qual, '') LIKE '%company-project-images%'
      AND COALESCE(v_policy_qual, '') LIKE '%is_company_verified(cp.company_id)%'
      AND COALESCE(v_policy_qual, '') ~ 'storage_project_id_from_path\((objects\.)?name\)'
      AND COALESCE(v_policy_qual, '') ~ 'storage_project_company_id_from_path\((objects\.)?name\)'
      AND COALESCE(v_policy_qual, '') !~* '\mcompanies\M'
      AND COALESCE(v_policy_qual, '') !~* '\mc\.name\M';

    IF NOT (v_is_known_before OR v_is_expected_after) THEN
      RAISE EXCEPTION
        'SEC1RG0B3_GUARD_FAIL: Existing policy company_project_images_storage_public_select does not match expected BEFORE or AFTER definition (cmd=%, roles=%, qual=%).',
        v_policy_cmd, v_policy_roles, v_policy_qual;
    END IF;
  END IF;
END
$preflight$;

-- Top-level policy replacement (intercepted by supautils.policy_grants for postgres)
DROP POLICY IF EXISTS "company_project_images_storage_public_select" ON storage.objects;

CREATE POLICY "company_project_images_storage_public_select"
  ON storage.objects
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'company-project-images'::text
    AND EXISTS (
      SELECT 1
      FROM public.company_projects cp
      WHERE cp.id = public.storage_project_id_from_path(storage.objects.name)
        AND cp.company_id = public.storage_project_company_id_from_path(storage.objects.name)
        AND cp.status = 'published'::text
        AND public.is_company_verified(cp.company_id)
    )
  );

DO $postverify$
DECLARE
  v_cmd         text;
  v_permissive  text;
  v_roles       text[];
  v_qual        text;
  v_with_check  text;
  v_sibling_cnt integer;
  v_rls_enabled boolean;
BEGIN
  SELECT
    p.cmd,
    p.permissive,
    ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1),
    p.qual,
    p.with_check
  INTO
    v_cmd,
    v_permissive,
    v_roles,
    v_qual,
    v_with_check
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
    AND p.policyname = 'company_project_images_storage_public_select';

  IF v_cmd IS DISTINCT FROM 'SELECT'
     OR v_permissive IS DISTINCT FROM 'PERMISSIVE'
     OR v_roles IS DISTINCT FROM ARRAY['anon', 'authenticated']::text[]
     OR v_with_check IS NOT NULL THEN
    RAISE EXCEPTION
      'SEC1RG0B3_POSTVERIFY_FAIL: Policy metadata mismatch (cmd=%, permissive=%, roles=%, with_check=%).',
      v_cmd, v_permissive, v_roles, v_with_check;
  END IF;

  IF COALESCE(v_qual, '') NOT LIKE '%company-project-images%'
     OR COALESCE(v_qual, '') NOT LIKE '%published%'
     OR COALESCE(v_qual, '') NOT LIKE '%is_company_verified(cp.company_id)%'
     OR COALESCE(v_qual, '') !~ 'storage_project_id_from_path\((objects\.)?name\)'
     OR COALESCE(v_qual, '') !~ 'storage_project_company_id_from_path\((objects\.)?name\)'
     OR COALESCE(v_qual, '') ~* '\mcompanies\M'
     OR COALESCE(v_qual, '') ~* '\mc\.name\M' THEN
    RAISE EXCEPTION
      'SEC1RG0B3_POSTVERIFY_FAIL: Policy qual failed post-verification: %',
      v_qual;
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_sibling_cnt
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
    AND p.policyname IN (
      'company_project_images_storage_owner_insert',
      'company_project_images_storage_owner_update',
      'company_project_images_storage_owner_delete'
    );

  IF v_sibling_cnt <> 3 THEN
    RAISE EXCEPTION
      'SEC1RG0B3_POSTVERIFY_FAIL: Sibling owner policies count changed (expected 3, found %).',
      v_sibling_cnt;
  END IF;

  SELECT c.relrowsecurity
  INTO v_rls_enabled
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects';

  IF v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'SEC1RG0B3_POSTVERIFY_FAIL: RLS on storage.objects is no longer enabled.';
  END IF;

  RAISE NOTICE 'SEC1RG0B3_STORAGE_OK: company_project_images_storage_public_select decoupled from public.companies and path reference fixed to storage.objects.name.';
END
$postverify$;
