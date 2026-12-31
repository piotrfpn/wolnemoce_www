-- =============================================================================
-- WolneMoce — SEC.1RG.0B.1: Service Requests INSERT Authorization Hardening
-- =============================================================================
-- Scope (STRICTLY MINIMAL — compatible with current production frontend):
--   1. Replace ONLY RLS policy "service_requests_owner_insert" on
--      public.service_requests to enforce:
--        - auth.uid() = user_id
--        - company_id IS NOT NULL
--        - public.user_owns_company(company_id)
--        - status = 'pending'
--        - admin_handled_at IS NULL
--        - admin_handled_by IS NULL
--        - admin_response_note IS NULL
--   2. Revoke broad table-level (and any pre-existing column-level) INSERT on
--      public.service_requests from anon and authenticated (RESTRICT), then
--      grant column-level INSERT to authenticated strictly on the 6 columns
--      sent by the current client form:
--        (user_id, company_id, industry, proposed_service, reason, status).
--
-- Intentionally preserved (out of scope):
--   - Policies "service_requests_owner_select" and "service_requests_admin_all"
--   - Existing SELECT, UPDATE, DELETE grants for anon / authenticated
--   - All existing service_role privileges
--   - Nullable definition of public.service_requests.company_id
--   - Column DEFAULT 'pending' on public.service_requests.status
--   - Existing triggers, constraints, indexes, helper functions, DEFAULT ACLs
--
-- Transaction & Timeout Contract:
--   - Execute inside an explicit transaction (Supabase CLI migration runner or
--     operator BEGIN ... COMMIT). No BEGIN/COMMIT embedded here.
--   - SET LOCAL lock_timeout = '5s' and SET LOCAL statement_timeout = '30s'
--     precede the DO block and are verified fail-closed by Guard 0.
-- =============================================================================

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $wm_sec1rg0b1$
DECLARE
  v_expected_insert_cols constant text[] := ARRAY[
    'user_id',
    'company_id',
    'industry',
    'proposed_service',
    'reason',
    'status'
  ];
  v_before_preserved_privs jsonb;
  v_after_preserved_privs jsonb;
  v_unexpected_policies text;
  v_col record;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Guard 0: verify required timeout settings are active inside a transaction
  -- ---------------------------------------------------------------------------
  IF (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'lock_timeout') <> '5000'
     OR (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'statement_timeout') <> '30000'
  THEN
    RAISE EXCEPTION
      'SEC1RG0B1_GUARD_FAIL: Active lock_timeout=5s (5000ms) and statement_timeout=30s (30000ms) must be set inside an explicit transaction (got lock_timeout=%ms, statement_timeout=%ms).',
      (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'lock_timeout'),
      (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'statement_timeout');
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 1: verify migration role, table, RLS, columns, default, helper funcs
  -- ---------------------------------------------------------------------------
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: Unexpected migration role: %', current_user;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'service_requests'
      AND c.relkind = 'r'
      AND c.relowner = 'postgres'::regrole
      AND c.relrowsecurity = true
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: public.service_requests missing, wrong owner, or RLS disabled.';
  END IF;

  IF to_regprocedure('public.user_owns_company(uuid)') IS NULL
     OR to_regprocedure('public.is_admin()') IS NULL
     OR NOT has_function_privilege('authenticated', 'public.user_owns_company(uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.is_admin()', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: Missing helper function or EXECUTE privilege for authenticated.';
  END IF;

  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.service_requests'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attname = ANY (ARRAY[
        'user_id',
        'company_id',
        'industry',
        'proposed_service',
        'reason',
        'status',
        'admin_handled_at',
        'admin_handled_by',
        'admin_response_note'
      ])
  ) <> 9 THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: Missing one or more expected columns on public.service_requests.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute a
    JOIN pg_catalog.pg_attrdef d
      ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attrelid = 'public.service_requests'::regclass
      AND a.attname = 'status'
      AND NOT a.attisdropped
      AND pg_catalog.pg_get_expr(d.adbin, d.adrelid) = '''pending''::text'
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: public.service_requests.status DEFAULT is not ''pending''::text.';
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 2: verify existing policies and absence of direct PUBLIC INSERT ACLs
  -- ---------------------------------------------------------------------------
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'service_requests'
      AND policyname = 'service_requests_admin_all'
      AND permissive = 'PERMISSIVE'
      AND cmd = 'ALL'
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'service_requests'
      AND policyname = 'service_requests_owner_select'
      AND permissive = 'PERMISSIVE'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: Expected admin/owner SELECT policies missing on public.service_requests.';
  END IF;

  SELECT pg_catalog.string_agg(policyname, ', ' ORDER BY policyname)
  INTO v_unexpected_policies
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'service_requests'
    AND permissive = 'PERMISSIVE'
    AND cmd IN ('INSERT', 'ALL')
    AND policyname NOT IN ('service_requests_admin_all', 'service_requests_owner_insert');

  IF v_unexpected_policies IS NOT NULL THEN
    RAISE EXCEPTION
      'SEC1RG0B1_GUARD_FAIL: Unexpected PERMISSIVE INSERT/ALL policies present on public.service_requests: %',
      v_unexpected_policies;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) AS a
    WHERE c.oid = 'public.service_requests'::regclass
      AND a.grantee = 0
      AND a.privilege_type = 'INSERT'
  ) OR EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute att
    CROSS JOIN LATERAL pg_catalog.aclexplode(att.attacl) AS a
    WHERE att.attrelid = 'public.service_requests'::regclass
      AND att.attnum > 0
      AND NOT att.attisdropped
      AND a.grantee = 0
      AND a.privilege_type = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: Direct PUBLIC INSERT privilege detected on public.service_requests.';
  END IF;

  -- Snapshot out-of-scope privileges that must remain completely unchanged
  SELECT pg_catalog.jsonb_build_object(
    'anon_select', has_table_privilege('anon', 'public.service_requests', 'SELECT'),
    'anon_update', has_table_privilege('anon', 'public.service_requests', 'UPDATE'),
    'anon_delete', has_table_privilege('anon', 'public.service_requests', 'DELETE'),
    'auth_select', has_table_privilege('authenticated', 'public.service_requests', 'SELECT'),
    'auth_update', has_table_privilege('authenticated', 'public.service_requests', 'UPDATE'),
    'auth_delete', has_table_privilege('authenticated', 'public.service_requests', 'DELETE'),
    'svc_select',  has_table_privilege('service_role', 'public.service_requests', 'SELECT'),
    'svc_insert',  has_table_privilege('service_role', 'public.service_requests', 'INSERT'),
    'svc_update',  has_table_privilege('service_role', 'public.service_requests', 'UPDATE'),
    'svc_delete',  has_table_privilege('service_role', 'public.service_requests', 'DELETE')
  )
  INTO v_before_preserved_privs;

  IF NOT (v_before_preserved_privs ->> 'auth_select')::boolean
     OR NOT (v_before_preserved_privs ->> 'auth_update')::boolean
     OR NOT (v_before_preserved_privs ->> 'svc_select')::boolean
     OR NOT (v_before_preserved_privs ->> 'svc_insert')::boolean
     OR NOT (v_before_preserved_privs ->> 'svc_update')::boolean
     OR NOT (v_before_preserved_privs ->> 'svc_delete')::boolean
  THEN
    RAISE EXCEPTION 'SEC1RG0B1_GUARD_FAIL: Unexpected baseline CRUD privileges on public.service_requests: %', v_before_preserved_privs;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Step 1: Replace ONLY service_requests_owner_insert RLS policy
  -- ---------------------------------------------------------------------------
  DROP POLICY IF EXISTS "service_requests_owner_insert" ON public.service_requests;

  CREATE POLICY "service_requests_owner_insert"
    ON public.service_requests
    AS PERMISSIVE
    FOR INSERT
    TO authenticated
    WITH CHECK (
      auth.uid() = user_id
      AND company_id IS NOT NULL
      AND public.user_owns_company(company_id)
      AND status = 'pending'
      AND admin_handled_at IS NULL
      AND admin_handled_by IS NULL
      AND admin_response_note IS NULL
    );

  -- ---------------------------------------------------------------------------
  -- Step 2: Restrict INSERT ACL for anon and authenticated to 6 allowlisted cols
  --   Note: In PostgreSQL, table-level REVOKE INSERT also revokes any existing
  --   column-level INSERT grants made by the same grantor on that table.
  -- ---------------------------------------------------------------------------
  REVOKE INSERT ON TABLE public.service_requests
    FROM anon, authenticated
    RESTRICT;

  GRANT INSERT (
    user_id,
    company_id,
    industry,
    proposed_service,
    reason,
    status
  ) ON TABLE public.service_requests
    TO authenticated;

  -- ---------------------------------------------------------------------------
  -- Step 3: Atomic post-change verification (fail-closed)
  -- ---------------------------------------------------------------------------
  IF has_table_privilege('anon', 'public.service_requests', 'INSERT')
     OR has_any_column_privilege('anon', 'public.service_requests', 'INSERT')
  THEN
    RAISE EXCEPTION 'SEC1RG0B1_VERIFY_FAIL: anon still retains effective INSERT privilege on public.service_requests.';
  END IF;

  IF has_table_privilege('authenticated', 'public.service_requests', 'INSERT') THEN
    RAISE EXCEPTION 'SEC1RG0B1_VERIFY_FAIL: authenticated still retains table-level INSERT privilege on public.service_requests.';
  END IF;

  FOR v_col IN
    SELECT a.attname
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.service_requests'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
    ORDER BY a.attnum
  LOOP
    IF v_col.attname = ANY (v_expected_insert_cols) THEN
      IF NOT has_column_privilege('authenticated', 'public.service_requests', v_col.attname, 'INSERT') THEN
        RAISE EXCEPTION 'SEC1RG0B1_VERIFY_FAIL: authenticated missing required INSERT privilege on column %.', v_col.attname;
      END IF;
    ELSE
      IF has_column_privilege('authenticated', 'public.service_requests', v_col.attname, 'INSERT') THEN
        RAISE EXCEPTION 'SEC1RG0B1_VERIFY_FAIL: authenticated retains forbidden INSERT privilege on column %.', v_col.attname;
      END IF;
    END IF;
  END LOOP;

  SELECT pg_catalog.jsonb_build_object(
    'anon_select', has_table_privilege('anon', 'public.service_requests', 'SELECT'),
    'anon_update', has_table_privilege('anon', 'public.service_requests', 'UPDATE'),
    'anon_delete', has_table_privilege('anon', 'public.service_requests', 'DELETE'),
    'auth_select', has_table_privilege('authenticated', 'public.service_requests', 'SELECT'),
    'auth_update', has_table_privilege('authenticated', 'public.service_requests', 'UPDATE'),
    'auth_delete', has_table_privilege('authenticated', 'public.service_requests', 'DELETE'),
    'svc_select',  has_table_privilege('service_role', 'public.service_requests', 'SELECT'),
    'svc_insert',  has_table_privilege('service_role', 'public.service_requests', 'INSERT'),
    'svc_update',  has_table_privilege('service_role', 'public.service_requests', 'UPDATE'),
    'svc_delete',  has_table_privilege('service_role', 'public.service_requests', 'DELETE')
  )
  INTO v_after_preserved_privs;

  IF v_after_preserved_privs IS DISTINCT FROM v_before_preserved_privs THEN
    RAISE EXCEPTION
      'SEC1RG0B1_VERIFY_FAIL: Out-of-scope privileges changed (before=%, after=%).',
      v_before_preserved_privs,
      v_after_preserved_privs;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'service_requests'
      AND policyname = 'service_requests_owner_insert'
      AND permissive = 'PERMISSIVE'
      AND cmd = 'INSERT'
      AND roles = ARRAY['authenticated']::name[]
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B1_VERIFY_FAIL: New service_requests_owner_insert policy missing after creation.';
  END IF;

  RAISE NOTICE 'SEC1RG0B1_OK: service_requests INSERT RLS and 6-column ACL hardening verified.';
END;
$wm_sec1rg0b1$;
