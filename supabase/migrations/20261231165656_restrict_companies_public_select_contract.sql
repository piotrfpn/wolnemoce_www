-- =============================================================================
-- Migration: 20261231165656_restrict_companies_public_select_contract.sql
-- Sprint:    SEC.1RG.0C — Company Data Protection (CONTRACT Phase)
-- Target:    public.companies (RLS policies & client table/column ACLs)
--
-- Summary:
--   1. Closes direct public SELECT access on public.companies by dropping
--      policy "companies_public_select" (USING (true) FOR anon, authenticated).
--   2. Creates explicit owner-scoped SELECT policy "companies_owner_select"
--      (FOR SELECT TO authenticated USING (auth.uid() = user_id)) so company
--      owners keep full read/write access in the company panel while non-owner
--      authenticated users receive 0 rows for other companies.
--   3. Revokes ALL table/column privileges on public.companies from PUBLIC and
--      anon (direct SELECT, INSERT, UPDATE, DELETE -> 42501 permission denied).
--   4. Preserves authenticated privileges (SELECT, INSERT, UPDATE, DELETE),
--      service_role privileges, companies_admin_all, companies_owner_insert/
--      update/delete, prevent_company_self_verification_trigger,
--      set_companies_updated_at, public.public_companies, and all EXPAND RPCs.
--
-- Prerequisites (enforced fail-closed by Guard 1):
--   - EXPAND migration (20261231142115_companies_public_projection_expand.sql)
--   - Storage Compatibility migration
--     (20261231160829_decouple_project_image_storage_policy_from_companies.sql)
--   - Zero remaining RLS policies outside public.companies referencing companies.
--
-- Transaction contract:
--   Must execute inside a single explicit transaction (e.g. supabase migration up
--   or psql -1 -v ON_ERROR_STOP=1).
-- =============================================================================

DO $sec1rg0c_contract$
DECLARE
  v_owner                  text;
  v_rls_enabled            boolean;
  v_view_ok                boolean;
  v_icv_ok                 boolean;
  v_dup_ok                 boolean;
  v_rfq_ok                 boolean;
  v_other_dep_cnt          integer;
  v_trigger_cnt            integer;
  v_preserved_pol_cnt      integer;
  v_unexpected_pol_names   text[];
  v_has_public_select      boolean;
  v_has_owner_select       boolean;
  v_public_select_ok       boolean;
  v_owner_select_ok        boolean;
  v_anon_inherited_cnt     integer;
  v_pol_names              text[];
  v_anon_col_privs         integer;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Guard 0: Require explicit transaction + defensive timeouts
  -- ---------------------------------------------------------------------------
  SET LOCAL lock_timeout = '5s';
  SET LOCAL statement_timeout = '30s';

  IF pg_catalog.current_setting('lock_timeout') <> '5s' THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Migration must execute inside an explicit transaction (SET LOCAL lock_timeout did not persist).';
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 1: Verify prerequisites (EXPAND + Storage Compatibility + triggers)
  -- ---------------------------------------------------------------------------
  SELECT pg_catalog.pg_get_userbyid(c.relowner), c.relrowsecurity
  INTO v_owner, v_rls_enabled
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'companies'
    AND c.relkind = 'r';

  IF v_owner IS DISTINCT FROM 'postgres' OR v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: public.companies missing, unexpected owner (%), or RLS disabled (%).',
      v_owner, v_rls_enabled;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'public_companies'
      AND c.relkind = 'v'
      AND c.relowner = 'postgres'::regrole
      AND c.reloptions @> ARRAY['security_barrier=true', 'security_invoker=false']::text[]
      AND pg_catalog.has_table_privilege('anon', c.oid, 'SELECT')
      AND pg_catalog.has_table_privilege('authenticated', c.oid, 'SELECT')
  )
  INTO v_view_ok;

  IF NOT v_view_ok THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Prerequisite view public.public_companies is missing or misconfigured (apply EXPAND first).';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = pg_catalog.to_regprocedure('public.is_company_verified(uuid)')
      AND p.proowner = 'postgres'::regrole
      AND p.prosecdef = true
      AND p.provolatile = 's'
      AND pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE')
  )
  INTO v_icv_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = pg_catalog.to_regprocedure('public.check_company_tax_identifier_status(text,text,text,uuid)')
      AND p.proowner = 'postgres'::regrole
      AND p.prosecdef = true
      AND p.provolatile = 's'
      AND NOT pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE')
  )
  INTO v_dup_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = pg_catalog.to_regprocedure('public.get_my_sent_inquiry_companies(uuid[])')
      AND p.proowner = 'postgres'::regrole
      AND p.prosecdef = true
      AND p.provolatile = 's'
      AND NOT pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')
      AND pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE')
  )
  INTO v_rfq_ok;

  IF NOT (v_icv_ok AND v_dup_ok AND v_rfq_ok) THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Prerequisite EXPAND RPCs missing or misconfigured (is_company_verified=%, duplicate_check=%, sent_rfq=%).',
      v_icv_ok, v_dup_ok, v_rfq_ok;
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_other_dep_cnt
  FROM pg_catalog.pg_policies p
  WHERE p.tablename <> 'companies'
    AND (
      COALESCE(p.qual, '') ~* '\mcompanies\M'
      OR COALESCE(p.with_check, '') ~* '\mcompanies\M'
    );

  IF v_other_dep_cnt <> 0 THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Found % RLS policies outside public.companies still referencing companies (apply Storage Compatibility first).',
      v_other_dep_cnt;
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_trigger_cnt
  FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.companies'::regclass
    AND NOT t.tgisinternal
    AND t.tgenabled <> 'D'
    AND t.tgname IN ('prevent_company_self_verification_trigger', 'set_companies_updated_at');

  IF v_trigger_cnt <> 2 THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Expected 2 enabled protection/timestamp triggers on public.companies, found %.',
      v_trigger_cnt;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 2: Exact match against approved STAGING policy definitions
  --          (strictly rejects widened expressions such as OR true)
  -- ---------------------------------------------------------------------------
  SELECT pg_catalog.count(*)
  INTO v_preserved_pol_cnt
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'companies'
    AND p.permissive = 'PERMISSIVE'
    AND ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1) = ARRAY['authenticated']::text[]
    AND (
      (
        p.policyname = 'companies_admin_all'
        AND p.cmd = 'ALL'
        AND p.qual IN ('is_admin()', 'public.is_admin()')
        AND p.with_check IN ('is_admin()', 'public.is_admin()')
      )
      OR (
        p.policyname = 'companies_owner_insert'
        AND p.cmd = 'INSERT'
        AND p.qual IS NULL
        AND p.with_check IN ('(auth.uid() = user_id)', 'auth.uid() = user_id')
      )
      OR (
        p.policyname = 'companies_owner_update'
        AND p.cmd = 'UPDATE'
        AND p.qual IN ('(auth.uid() = user_id)', 'auth.uid() = user_id')
        AND p.with_check IN ('(auth.uid() = user_id)', 'auth.uid() = user_id')
      )
      OR (
        p.policyname = 'companies_owner_delete'
        AND p.cmd = 'DELETE'
        AND p.qual IN ('(auth.uid() = user_id)', 'auth.uid() = user_id')
        AND p.with_check IS NULL
      )
    );

  IF v_preserved_pol_cnt <> 4 THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Expected 4 exact preserved owner/admin policies on public.companies, found %.',
      v_preserved_pol_cnt;
  END IF;

  SELECT pg_catalog.array_agg(p.policyname ORDER BY p.policyname)
  INTO v_unexpected_pol_names
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'companies'
    AND p.policyname NOT IN (
      'companies_admin_all',
      'companies_owner_insert',
      'companies_owner_update',
      'companies_owner_delete',
      'companies_public_select',
      'companies_owner_select'
    );

  IF v_unexpected_pol_names IS NOT NULL THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Unexpected policies present on public.companies: %.',
      v_unexpected_pol_names;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename = 'companies' AND p.policyname = 'companies_public_select'
  ) INTO v_has_public_select;

  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename = 'companies' AND p.policyname = 'companies_owner_select'
  ) INTO v_has_owner_select;

  IF v_has_public_select AND v_has_owner_select THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Ambiguous state — both companies_public_select and companies_owner_select exist on public.companies.';
  END IF;

  IF NOT v_has_public_select AND NOT v_has_owner_select THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Neither companies_public_select (BEFORE) nor companies_owner_select (AFTER) exists on public.companies.';
  END IF;

  IF v_has_public_select THEN
    SELECT EXISTS (
      SELECT 1 FROM pg_catalog.pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename = 'companies'
        AND p.policyname = 'companies_public_select'
        AND p.cmd = 'SELECT'
        AND p.permissive = 'PERMISSIVE'
        AND ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1) = ARRAY['anon', 'authenticated']::text[]
        AND p.qual = 'true'
        AND p.with_check IS NULL
    ) INTO v_public_select_ok;

    IF NOT v_public_select_ok THEN
      RAISE EXCEPTION
        'SEC1RG0C_GUARD_FAIL: Existing companies_public_select does not match expected BEFORE definition.';
    END IF;
  END IF;

  IF v_has_owner_select THEN
    SELECT EXISTS (
      SELECT 1 FROM pg_catalog.pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename = 'companies'
        AND p.policyname = 'companies_owner_select'
        AND p.cmd = 'SELECT'
        AND p.permissive = 'PERMISSIVE'
        AND ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1) = ARRAY['authenticated']::text[]
        AND p.qual IN ('(auth.uid() = user_id)', 'auth.uid() = user_id')
        AND p.with_check IS NULL
    ) INTO v_owner_select_ok;

    IF NOT v_owner_select_ok THEN
      RAISE EXCEPTION
        'SEC1RG0C_GUARD_FAIL: Existing companies_owner_select does not match expected CONTRACT definition.';
    END IF;
  END IF;

  -- Verify authenticated retains required CRUD grants and anon has no inherited parent roles
  IF NOT (
    pg_catalog.has_table_privilege('authenticated', 'public.companies', 'SELECT')
    AND pg_catalog.has_table_privilege('authenticated', 'public.companies', 'INSERT')
    AND pg_catalog.has_table_privilege('authenticated', 'public.companies', 'UPDATE')
    AND pg_catalog.has_table_privilege('authenticated', 'public.companies', 'DELETE')
  ) THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: authenticated is missing expected SELECT/INSERT/UPDATE/DELETE privileges on public.companies.';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_anon_inherited_cnt
  FROM pg_catalog.pg_auth_members m
  JOIN pg_catalog.pg_roles r ON r.oid = m.member
  WHERE r.rolname = 'anon';

  IF v_anon_inherited_cnt <> 0 THEN
    RAISE EXCEPTION
      'SEC1RG0C_GUARD_FAIL: Role anon unexpectedly inherits % parent role(s); review privilege inheritance before CONTRACT.',
      v_anon_inherited_cnt;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Step 1: Remove direct public SELECT policy and add owner-scoped SELECT policy
  -- ---------------------------------------------------------------------------
  DROP POLICY IF EXISTS "companies_public_select" ON public.companies;

  DROP POLICY IF EXISTS "companies_owner_select" ON public.companies;

  CREATE POLICY "companies_owner_select"
    ON public.companies
    AS PERMISSIVE
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

  -- ---------------------------------------------------------------------------
  -- Step 2: Revoke all direct table/column privileges on public.companies from
  --         PUBLIC and anon (leaving authenticated arwd & service_role intact)
  -- ---------------------------------------------------------------------------
  REVOKE ALL PRIVILEGES ON TABLE public.companies FROM PUBLIC, anon;

  -- ---------------------------------------------------------------------------
  -- Post-verification: fail-closed proof of final RLS & effective ACL state
  -- ---------------------------------------------------------------------------
  SELECT pg_catalog.pg_get_userbyid(c.relowner), c.relrowsecurity
  INTO v_owner, v_rls_enabled
  FROM pg_catalog.pg_class c
  WHERE c.oid = 'public.companies'::regclass;

  IF v_owner IS DISTINCT FROM 'postgres' OR v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: public.companies owner/RLS state altered.';
  END IF;

  SELECT pg_catalog.array_agg(p.policyname ORDER BY p.policyname)
  INTO v_pol_names
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename = 'companies';

  IF v_pol_names IS DISTINCT FROM ARRAY[
    'companies_admin_all',
    'companies_owner_delete',
    'companies_owner_insert',
    'companies_owner_select',
    'companies_owner_update'
  ]::text[] THEN
    RAISE EXCEPTION
      'SEC1RG0C_POSTVERIFY_FAIL: Unexpected policy set on public.companies: %.',
      v_pol_names;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'companies'
      AND p.policyname = 'companies_owner_select'
      AND p.cmd = 'SELECT'
      AND p.permissive = 'PERMISSIVE'
      AND ARRAY(SELECT r::text FROM pg_catalog.unnest(p.roles) AS r ORDER BY 1) = ARRAY['authenticated']::text[]
      AND p.qual IN ('(auth.uid() = user_id)', 'auth.uid() = user_id')
      AND p.with_check IS NULL
  )
  INTO v_owner_select_ok;

  IF NOT v_owner_select_ok THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: companies_owner_select metadata mismatch.';
  END IF;

  -- Confirm anon has ZERO effective table or column privileges on public.companies
  IF pg_catalog.has_table_privilege('anon', 'public.companies', 'SELECT')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'INSERT')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'UPDATE')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'DELETE')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'TRUNCATE')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'REFERENCES')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'TRIGGER')
     OR pg_catalog.has_table_privilege('anon', 'public.companies', 'MAINTAIN') THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: anon still holds table privilege(s) on public.companies.';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_anon_col_privs
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.companies'::regclass
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND (
      pg_catalog.has_column_privilege('anon', 'public.companies', a.attname, 'SELECT')
      OR pg_catalog.has_column_privilege('anon', 'public.companies', a.attname, 'INSERT')
      OR pg_catalog.has_column_privilege('anon', 'public.companies', a.attname, 'UPDATE')
      OR pg_catalog.has_column_privilege('anon', 'public.companies', a.attname, 'REFERENCES')
    );

  IF v_anon_col_privs <> 0 THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: anon still holds column-level privilege(s) on % column(s) of public.companies.', v_anon_col_privs;
  END IF;

  -- Confirm authenticated keeps exact SELECT/INSERT/UPDATE/DELETE (no blanket revoke, no excess Dxtm)
  IF NOT (
    pg_catalog.has_table_privilege('authenticated', 'public.companies', 'SELECT')
    AND pg_catalog.has_table_privilege('authenticated', 'public.companies', 'INSERT')
    AND pg_catalog.has_table_privilege('authenticated', 'public.companies', 'UPDATE')
    AND pg_catalog.has_table_privilege('authenticated', 'public.companies', 'DELETE')
  )
     OR pg_catalog.has_table_privilege('authenticated', 'public.companies', 'TRUNCATE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.companies', 'REFERENCES')
     OR pg_catalog.has_table_privilege('authenticated', 'public.companies', 'TRIGGER')
     OR pg_catalog.has_table_privilege('authenticated', 'public.companies', 'MAINTAIN') THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: authenticated privilege set on public.companies is not exact arwd.';
  END IF;

  -- Confirm service_role retains each required privilege individually (AND, not OR)
  IF NOT (
    pg_catalog.has_table_privilege('service_role', 'public.companies', 'SELECT')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'INSERT')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'UPDATE')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'DELETE')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'TRUNCATE')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'REFERENCES')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'TRIGGER')
    AND pg_catalog.has_table_privilege('service_role', 'public.companies', 'MAINTAIN')
  ) THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: service_role privileges on public.companies altered.';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_trigger_cnt
  FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.companies'::regclass
    AND NOT t.tgisinternal
    AND t.tgenabled <> 'D'
    AND t.tgname IN ('prevent_company_self_verification_trigger', 'set_companies_updated_at');

  IF v_trigger_cnt <> 2 THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: Expected 2 enabled triggers on public.companies, found %.', v_trigger_cnt;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'public_companies'
      AND c.relkind = 'v'
      AND pg_catalog.has_table_privilege('anon', c.oid, 'SELECT')
      AND pg_catalog.has_table_privilege('authenticated', c.oid, 'SELECT')
  )
  INTO v_view_ok;

  IF NOT v_view_ok THEN
    RAISE EXCEPTION 'SEC1RG0C_POSTVERIFY_FAIL: public.public_companies is no longer readable by anon/authenticated.';
  END IF;

  RAISE NOTICE 'SEC1RG0C_CONTRACT_OK: public.companies direct public SELECT closed (anon revoked, companies_owner_select enforced, owner/admin CRUD & public_companies/RPCs preserved).';
END
$sec1rg0c_contract$;
