-- =============================================================================
-- Migration: 20261231181704_add_project_image_storage_owner_select.sql
-- Sprint:    SEC.1RG.0C.3 — Storage Owner/Admin SELECT Policy Fix
-- Target:    storage.objects policy "company_project_images_storage_owner_select"
--
-- Summary:
--   Adds the missing SELECT policy on storage.objects for bucket
--   'company-project-images' scoped strictly to authenticated company owners
--   and administrators (all project statuses: draft, pending, published,
--   rejected, archived; verified and unverified companies).
--
--   Without this policy, Supabase Storage API list/update/remove operations
--   fail silently or with RLS errors for non-published projects (and for
--   published projects after owner image modification triggers demotion to
--   'pending'), leaving orphaned files in Storage.
--
--   Leaves company_project_images_storage_public_select and all sibling owner
--   policies untouched. Zero permissions added for anon or PUBLIC.
--   Zero direct references to public.companies.
--
-- Execution model:
--   Uses top-level DROP POLICY IF EXISTS / CREATE POLICY on storage.objects
--   without ALTER TABLE or SET ROLE supabase_storage_admin. Officially
--   supported on Supabase hosted PostgreSQL via supautils.policy_grants.
--   Must run inside a single explicit transaction (supabase db push or
--   psql -1 -v ON_ERROR_STOP=1).
-- =============================================================================

DO $preflight$
DECLARE
  v_rls_enabled        boolean;
  v_bucket_exists      boolean;
  v_policy_exists      boolean;
  v_policy_cmd         text;
  v_policy_permissive  text;
  v_policy_roles       text[];
  v_policy_qual        text;
  v_policy_with_check  text;
  v_sibling_cnt        integer;
  v_is_expected_after  boolean;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Guard 0: Require explicit transaction + defensive timeouts
  -- ---------------------------------------------------------------------------
  SET LOCAL lock_timeout = '5s';
  SET LOCAL statement_timeout = '30s';

  IF pg_catalog.current_setting('lock_timeout') IS DISTINCT FROM '5s' THEN
    RAISE EXCEPTION
      'SEC1RG0C3_GUARD_FAIL: Migration must execute inside an explicit transaction (SET LOCAL lock_timeout did not persist).';
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 1: Verify required objects, bucket, RLS, helpers, and sibling policies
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
      'SEC1RG0C3_GUARD_FAIL: storage.objects missing or does not have RLS enabled (relrowsecurity=%).',
      v_rls_enabled;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM storage.buckets b
    WHERE b.id = 'company-project-images'
  )
  INTO v_bucket_exists;

  IF v_bucket_exists IS DISTINCT FROM true THEN
    RAISE EXCEPTION
      'SEC1RG0C3_GUARD_FAIL: Required Storage bucket company-project-images does not exist.';
  END IF;

  IF pg_catalog.to_regclass('public.company_projects') IS NULL THEN
    RAISE EXCEPTION
      'SEC1RG0C3_GUARD_FAIL: Required table public.company_projects does not exist.';
  END IF;

  IF pg_catalog.to_regprocedure('public.is_admin()') IS NULL
     OR pg_catalog.to_regprocedure('public.user_owns_company(uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.storage_project_company_id_from_path(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.storage_project_id_from_path(text)') IS NULL THEN
    RAISE EXCEPTION
      'SEC1RG0C3_GUARD_FAIL: Required helper function(s) missing (is_admin / user_owns_company / storage_project_company_id_from_path / storage_project_id_from_path).';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_sibling_cnt
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
    AND p.policyname IN (
      'company_project_images_storage_owner_insert',
      'company_project_images_storage_owner_update',
      'company_project_images_storage_owner_delete',
      'company_project_images_storage_public_select'
    );

  IF v_sibling_cnt IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION
      'SEC1RG0C3_GUARD_FAIL: Expected 4 sibling policies for company-project-images on storage.objects, found %.',
      v_sibling_cnt;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 2: Fail-closed idempotency check if policy already exists
  -- ---------------------------------------------------------------------------
  SELECT
    true,
    p.cmd,
    p.permissive,
    ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1),
    p.qual,
    p.with_check
  INTO
    v_policy_exists,
    v_policy_cmd,
    v_policy_permissive,
    v_policy_roles,
    v_policy_qual,
    v_policy_with_check
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
    AND p.policyname = 'company_project_images_storage_owner_select';

  IF COALESCE(v_policy_exists, false) THEN
    v_is_expected_after :=
      v_policy_cmd = 'SELECT'
      AND v_policy_permissive = 'PERMISSIVE'
      AND v_policy_roles = ARRAY['authenticated']::text[]
      AND v_policy_with_check IS NULL
      AND COALESCE(v_policy_qual, '') LIKE '%company-project-images%'
      AND COALESCE(v_policy_qual, '') LIKE '%is_admin()%'
      AND COALESCE(v_policy_qual, '') LIKE '%user_owns_company(%'
      AND COALESCE(v_policy_qual, '') ~ '\mcompany_projects\M'
      AND COALESCE(v_policy_qual, '') ~ 'storage_project_id_from_path\((objects\.)?name\)'
      AND COALESCE(v_policy_qual, '') ~ 'storage_project_company_id_from_path\((objects\.)?name\)'
      AND COALESCE(v_policy_qual, '') !~* '\mcompanies\M'
      AND COALESCE(v_policy_qual, '') !~* '\mpublished\M';

    IF v_is_expected_after IS DISTINCT FROM true THEN
      RAISE EXCEPTION
        'SEC1RG0C3_GUARD_FAIL: Existing policy company_project_images_storage_owner_select does not match expected definition (cmd=%, roles=%, qual=%).',
        v_policy_cmd, v_policy_roles, v_policy_qual;
    END IF;
  END IF;
END
$preflight$;

-- Top-level idempotent policy creation (exact parity with sibling owner policies)
DROP POLICY IF EXISTS "company_project_images_storage_owner_select" ON storage.objects;

CREATE POLICY "company_project_images_storage_owner_select"
  ON storage.objects
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'company-project-images'::text
    AND (
      public.is_admin()
      OR public.user_owns_company(public.storage_project_company_id_from_path(name))
    )
    AND EXISTS (
      SELECT 1
      FROM public.company_projects cp
      WHERE cp.id = public.storage_project_id_from_path(storage.objects.name)
        AND cp.company_id = public.storage_project_company_id_from_path(storage.objects.name)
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
    AND p.policyname = 'company_project_images_storage_owner_select';

  IF v_cmd IS DISTINCT FROM 'SELECT'
     OR v_permissive IS DISTINCT FROM 'PERMISSIVE'
     OR v_roles IS DISTINCT FROM ARRAY['authenticated']::text[]
     OR v_with_check IS NOT NULL THEN
    RAISE EXCEPTION
      'SEC1RG0C3_POSTVERIFY_FAIL: Policy metadata mismatch (cmd=%, permissive=%, roles=%, with_check=%).',
      v_cmd, v_permissive, v_roles, v_with_check;
  END IF;

  IF COALESCE(v_qual, '') NOT LIKE '%company-project-images%'
     OR COALESCE(v_qual, '') NOT LIKE '%is_admin()%'
     OR COALESCE(v_qual, '') NOT LIKE '%user_owns_company(%'
     OR COALESCE(v_qual, '') !~ '\mcompany_projects\M'
     OR COALESCE(v_qual, '') !~ 'storage_project_id_from_path\((objects\.)?name\)'
     OR COALESCE(v_qual, '') !~ 'storage_project_company_id_from_path\((objects\.)?name\)'
     OR COALESCE(v_qual, '') ~* '\mcompanies\M'
     OR COALESCE(v_qual, '') ~* '\mpublished\M' THEN
    RAISE EXCEPTION
      'SEC1RG0C3_POSTVERIFY_FAIL: Policy qual failed post-verification: %',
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
      'company_project_images_storage_owner_delete',
      'company_project_images_storage_public_select'
    );

  IF v_sibling_cnt IS DISTINCT FROM 4 THEN
    RAISE EXCEPTION
      'SEC1RG0C3_POSTVERIFY_FAIL: Sibling policies count changed (expected 4, found %).',
      v_sibling_cnt;
  END IF;

  SELECT c.relrowsecurity
  INTO v_rls_enabled
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects';

  IF v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'SEC1RG0C3_POSTVERIFY_FAIL: RLS on storage.objects is no longer enabled.';
  END IF;

  RAISE NOTICE 'SEC1RG0C3_STORAGE_OK: company_project_images_storage_owner_select active for authenticated owners/admins across all project statuses.';
END
$postverify$;
