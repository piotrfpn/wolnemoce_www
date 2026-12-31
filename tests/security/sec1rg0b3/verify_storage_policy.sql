-- =============================================================================
-- SEC.1RG.0B.3 — Isolated Local SQL/RLS Verification for Storage Policy
-- Target: LOCAL PG 17.11 Test Lab ONLY (127.0.0.1:55433, sec1rg0b2_test)
--
-- Safety invariants (fail-closed):
--   - Runs ENTIRELY inside BEGIN ... ROLLBACK (zero persistent changes).
--   - Verifies exact local system_identifier = 7725464297672578464 and
--     current_database() = 'sec1rg0b2_test'; rejects LIVE / STAGING / others.
--   - Zero CREATE/ALTER/DROP ROLE operations.
--   - Covers all 7 scenarios from SEC.1RG.0B.3 Section 6, including simulating
--     future CONTRACT (revoking SELECT on public.companies from anon/authenticated
--     and dropping companies_public_select inside the rolled-back transaction).
--
-- Run (after password prompt on local PG 17.11 Test Lab):
--   psql -h 127.0.0.1 -p 55433 -U postgres -d sec1rg0b2_test -v ON_ERROR_STOP=1 ^
--     -f tests/security/sec1rg0b3/verify_storage_policy.sql
-- =============================================================================

\set ON_ERROR_STOP on
BEGIN;

DO $guard$
DECLARE
  v_sysid text;
  v_db    text;
BEGIN
  SELECT system_identifier::text INTO v_sysid FROM pg_catalog.pg_control_system();
  v_db := current_database();

  IF v_sysid IN ('7632885393857617092', '7709920285411005668') THEN
    RAISE EXCEPTION 'BLOCKED: Refusing to run on LIVE or STAGING cluster (%).', v_sysid;
  END IF;

  IF v_sysid <> '7725464297672578464' OR v_db <> 'sec1rg0b2_test' THEN
    RAISE EXCEPTION 'BLOCKED: Expected local Test Lab (sysid=7725464297672578464, db=sec1rg0b2_test), got (sysid=%, db=%).', v_sysid, v_db;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    RAISE EXCEPTION 'BLOCKED: Required local test roles anon/authenticated are missing.';
  END IF;
END
$guard$;

-- Minimal ephemeral schema & objects (rolled back completely at end of script)
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;

CREATE SCHEMA IF NOT EXISTS storage;
GRANT USAGE ON SCHEMA storage TO anon, authenticated;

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
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
GRANT SELECT ON storage.objects TO anon;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY,
  role text NOT NULL DEFAULT 'user'
);

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  name text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false
);
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.companies TO anon, authenticated;
DROP POLICY IF EXISTS companies_public_select ON public.companies;
CREATE POLICY companies_public_select ON public.companies FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.company_projects (
  id uuid PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES public.companies(id),
  status text NOT NULL
);
ALTER TABLE public.company_projects ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.company_projects TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.user_owns_company(target_company_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.companies WHERE id = target_company_id AND user_id = auth.uid());
$$;
GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_company_verified(p_company_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.companies c WHERE c.id = p_company_id AND c.is_verified = true);
$$;
GRANT EXECUTE ON FUNCTION public.is_company_verified(uuid) TO anon, authenticated;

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
GRANT EXECUTE ON FUNCTION public.storage_project_company_id_from_path(text) TO anon, authenticated;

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
GRANT EXECUTE ON FUNCTION public.storage_project_id_from_path(text) TO anon, authenticated;

DROP POLICY IF EXISTS company_projects_public_select_published ON public.company_projects;
CREATE POLICY company_projects_public_select_published ON public.company_projects
  FOR SELECT TO anon, authenticated
  USING (status = 'published'::text AND public.is_company_verified(company_id));

DROP POLICY IF EXISTS company_projects_owner_select ON public.company_projects;
CREATE POLICY company_projects_owner_select ON public.company_projects
  FOR SELECT TO anon, authenticated
  USING (public.user_owns_company(company_id));

DROP POLICY IF EXISTS company_projects_admin_all ON public.company_projects;
CREATE POLICY company_projects_admin_all ON public.company_projects
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('company-project-images', 'company-project-images', true),
  ('other-private-bucket', 'other-private-bucket', false)
ON CONFLICT (id) DO NOTHING;

-- Baseline BEFORE policies on storage.objects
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

-- Apply the actual migration candidate inside this rolled-back transaction!
\i supabase/migrations/20261231160829_decouple_project_image_storage_policy_from_companies.sql

-- Re-apply to prove controlled idempotency
\i supabase/migrations/20261231160829_decouple_project_image_storage_policy_from_companies.sql

-- Synthetic test dataset
INSERT INTO public.profiles (id, role) VALUES
  ('10000000-0000-0000-0000-000000000001', 'user'),
  ('10000000-0000-0000-0000-000000000002', 'user'),
  ('10000000-0000-0000-0000-000000000099', 'admin')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;

INSERT INTO public.companies (id, user_id, name, is_verified) VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Verified Co', true),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Unverified Co', false)
ON CONFLICT (id) DO UPDATE SET is_verified = EXCLUDED.is_verified;

INSERT INTO public.company_projects
  (id, company_id, created_by, title, slug, status)
VALUES
  (
    '30000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'Verified published project',
    'sec1rg0b3-verified-published',
    'published'
  ),
  (
    '30000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'Verified draft project',
    'sec1rg0b3-verified-draft',
    'draft'
  ),
  (
    '30000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000002',
    'Unverified published project',
    'sec1rg0b3-unverified-published',
    'published'
  )
ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;

DELETE FROM storage.objects WHERE bucket_id IN ('company-project-images', 'other-private-bucket');
INSERT INTO storage.objects (bucket_id, name) VALUES
  -- Should be visible to anon/authenticated (published + verified)
  ('company-project-images', 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/ok.jpg'),
  -- Unpublished draft of verified company -> MUST be hidden
  ('company-project-images', 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000002/draft.jpg'),
  -- Published project of UNVERIFIED company -> MUST be hidden
  ('company-project-images', 'companies/20000000-0000-0000-0000-000000000002/projects/30000000-0000-0000-0000-000000000003/unv.jpg'),
  -- Cross-company path mismatch (company2 path + company1 project) -> MUST be hidden
  ('company-project-images', 'companies/20000000-0000-0000-0000-000000000002/projects/30000000-0000-0000-0000-000000000001/cross.jpg'),
  -- Other bucket with valid path -> MUST be hidden
  ('other-private-bucket',   'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/other.jpg');

-- Simulate future CONTRACT on public.companies (revoke anon SELECT + drop companies_public_select!)
DROP POLICY IF EXISTS companies_public_select ON public.companies;
REVOKE SELECT ON public.companies FROM anon, authenticated;

-- Scenarios 1, 2, 3, 4, 7: anon SELECT under simulated CONTRACT
SET LOCAL ROLE anon;
DO $t_anon$
DECLARE
  v_cnt integer;
  v_name text;
BEGIN
  SELECT count(*), min(name) INTO v_cnt, v_name FROM storage.objects;
  IF v_cnt <> 1 OR v_name <> 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/ok.jpg' THEN
    RAISE EXCEPTION 'FAIL S1-S4/S7 (anon under CONTRACT): expected 1 ok.jpg, got cnt=% name=%', v_cnt, v_name;
  END IF;
  RAISE NOTICE 'PASS S1-S4/S7: anon under simulated CONTRACT sees ONLY published+verified object in company-project-images.';
END
$t_anon$;
RESET ROLE;

-- Scenario 5: Owner INSERT/DELETE + Admin INSERT/DELETE under simulated CONTRACT
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
DO $t_owner$
DECLARE
  v_cnt integer;
  v_del integer;
BEGIN
  -- Owner INSERT into own published project + DELETE (verifies both INSERT and SELECT+DELETE RLS)
  INSERT INTO storage.objects (bucket_id, name)
  VALUES ('company-project-images', 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/owner_new.jpg');
  DELETE FROM storage.objects
  WHERE bucket_id = 'company-project-images'
    AND name = 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/owner_new.jpg';
  GET DIAGNOSTICS v_del = ROW_COUNT;
  IF v_del <> 1 THEN
    RAISE EXCEPTION 'FAIL S5 (owner DELETE): expected 1 deleted row, got %', v_del;
  END IF;

  -- Owner INSERT into own draft project allowed by owner_insert policy
  INSERT INTO storage.objects (bucket_id, name)
  VALUES ('company-project-images', 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000002/owner_draft.jpg');

  -- Cross-company upload by owner1 into company2 MUST fail RLS
  BEGIN
    INSERT INTO storage.objects (bucket_id, name)
    VALUES ('company-project-images', 'companies/20000000-0000-0000-0000-000000000002/projects/30000000-0000-0000-0000-000000000003/hijack.jpg');
    RAISE EXCEPTION 'FAIL S4/S5: Cross-company owner INSERT was unexpectedly allowed.';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  SELECT count(*) INTO v_cnt FROM storage.objects;
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL S5 (owner SELECT): expected 1 published object, got %', v_cnt;
  END IF;
  RAISE NOTICE 'PASS S5 (owner): owner INSERT/DELETE preserved and cross-company INSERT blocked under simulated CONTRACT.';
END
$t_owner$;

SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000099', true);
DO $t_admin$
DECLARE v_del integer;
BEGIN
  INSERT INTO storage.objects (bucket_id, name)
  VALUES ('company-project-images', 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/admin_ok.jpg');
  DELETE FROM storage.objects
  WHERE bucket_id = 'company-project-images'
    AND name = 'companies/20000000-0000-0000-0000-000000000001/projects/30000000-0000-0000-0000-000000000001/admin_ok.jpg';
  GET DIAGNOSTICS v_del = ROW_COUNT;
  IF v_del <> 1 THEN
    RAISE EXCEPTION 'FAIL S5 (admin DELETE): expected 1 deleted row, got %', v_del;
  END IF;
  RAISE NOTICE 'PASS S5 (admin): admin INSERT/DELETE preserved under simulated CONTRACT.';
END
$t_admin$;
RESET ROLE;

-- Scenario 6: Zero direct reference to public.companies in storage.objects policies
DO $t_dep$
DECLARE v_bad integer;
BEGIN
  SELECT count(*) INTO v_bad
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND (COALESCE(qual, '') ~* '\mcompanies\M' OR COALESCE(with_check, '') ~* '\mcompanies\M');
  IF v_bad <> 0 THEN
    RAISE EXCEPTION 'FAIL S6: Found % storage.objects policies still referencing companies.', v_bad;
  END IF;
  RAISE NOTICE 'PASS S6: 0 storage.objects policies reference public.companies directly.';
END
$t_dep$;

ROLLBACK;
