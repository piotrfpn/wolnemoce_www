-- =============================================================================
-- WolneMoce — SEC.1RG.0B.1T: Executable Isolated Runtime Test Harness (T1–T20)
-- =============================================================================
-- Provides:
--   - Normalized full metadata snapshot capture & BEFORE/AFTER comparison (T14)
--   - Exact equality assertions for idempotency (T16) & rollback (T17, T18-T20)
--   - Complete executable runtime authorization suite (T1–T13 + empty auth.uid())
--     checking exact current_user, auth.uid(), is_admin(), SQLSTATE, ROW_COUNT.
-- =============================================================================

DROP SCHEMA IF EXISTS sec1rg0b1t_harness CASCADE;
CREATE SCHEMA sec1rg0b1t_harness;

CREATE TABLE sec1rg0b1t_harness.snapshots (
  label text PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL
);

CREATE TABLE sec1rg0b1t_harness.test_results (
  seq integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  test_id text NOT NULL,
  subcase text NOT NULL,
  expected text NOT NULL,
  actual text NOT NULL,
  sqlstate_code text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('PASS', 'FAIL')),
  evidence text NOT NULL DEFAULT ''
);

-- -----------------------------------------------------------------------------
-- 1. Full normalized metadata snapshot for BEFORE/AFTER, T14, T16, T17, T18-T20
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sec1rg0b1t_harness.capture_metadata_snapshot()
RETURNS jsonb
LANGUAGE sql
STABLE
AS $fn$
  WITH
  tbl_meta AS (
    SELECT jsonb_build_object(
      'owner', c.relowner::regrole::text,
      'relkind', c.relkind::text,
      'relrowsecurity', c.relrowsecurity,
      'relforcerowsecurity', c.relforcerowsecurity
    ) AS val
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'service_requests'
  ),
  cols_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'attnum', a.attnum,
          'attname', a.attname,
          'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
          'not_null', a.attnotnull,
          'default_expr', pg_catalog.pg_get_expr(d.adbin, d.adrelid)
        )
        ORDER BY a.attnum
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_attribute a
    LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attrelid = 'public.service_requests'::regclass
      AND a.attnum > 0 AND NOT a.attisdropped
  ),
  policies_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'policyname', policyname,
          'permissive', permissive,
          'roles', roles,
          'cmd', cmd,
          'qual', qual,
          'with_check', with_check
        )
        ORDER BY policyname
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'service_requests'
  ),
  table_acl_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'grantor', a.grantor::regrole::text,
          'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
          'privilege_type', a.privilege_type,
          'is_grantable', a.is_grantable
        )
        ORDER BY a.grantor::regrole::text,
                 CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
                 a.privilege_type, a.is_grantable
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) AS a
    WHERE c.oid = 'public.service_requests'::regclass
  ),
  col_acl_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'column_name', att.attname,
          'grantor', a.grantor::regrole::text,
          'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
          'privilege_type', a.privilege_type,
          'is_grantable', a.is_grantable
        )
        ORDER BY att.attname, a.grantor::regrole::text,
                 CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
                 a.privilege_type, a.is_grantable
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_attribute att
    CROSS JOIN LATERAL pg_catalog.aclexplode(att.attacl) AS a
    WHERE att.attrelid = 'public.service_requests'::regclass
      AND att.attnum > 0 AND NOT att.attisdropped
  ),
  funcs_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'signature', p.oid::regprocedure::text,
          'owner', p.proowner::regrole::text,
          'secdef', p.prosecdef,
          'volatile', p.provolatile::text,
          'config', p.proconfig,
          'acl', p.proacl::text,
          'def', pg_catalog.pg_get_functiondef(p.oid)
        )
        ORDER BY p.oid::regprocedure::text
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_proc p
    WHERE p.oid IN (
      to_regprocedure('public.is_admin()'),
      to_regprocedure('public.user_owns_company(uuid)'),
      to_regprocedure('public.set_updated_at()')
    )
  ),
  triggers_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'tgname', t.tgname,
          'tgenabled', t.tgenabled::text,
          'def', pg_catalog.pg_get_triggerdef(t.oid)
        )
        ORDER BY t.tgname
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'public.service_requests'::regclass
      AND NOT t.tgisinternal
  ),
  constraints_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'conname', con.conname,
          'contype', con.contype::text,
          'def', pg_catalog.pg_get_constraintdef(con.oid)
        )
        ORDER BY con.conname
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_constraint con
    WHERE con.conrelid = 'public.service_requests'::regclass
  ),
  defacl_meta AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'role', d.defaclrole::regrole::text,
          'schema', n.nspname,
          'objtype', d.defaclobjtype::text,
          'acl', d.defaclacl::text
        )
        ORDER BY d.defaclrole::regrole::text, n.nspname NULLS FIRST, d.defaclobjtype::text
      ),
      '[]'::jsonb
    ) AS val
    FROM pg_catalog.pg_default_acl d
    LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
  ),
  service_role_meta AS (
    SELECT jsonb_build_object(
      'bypassrls', (SELECT rolbypassrls FROM pg_catalog.pg_roles WHERE rolname = 'service_role'),
      'select',    has_table_privilege('service_role', 'public.service_requests', 'SELECT'),
      'insert',    has_table_privilege('service_role', 'public.service_requests', 'INSERT'),
      'update',    has_table_privilege('service_role', 'public.service_requests', 'UPDATE'),
      'delete',    has_table_privilege('service_role', 'public.service_requests', 'DELETE'),
      'truncate',  has_table_privilege('service_role', 'public.service_requests', 'TRUNCATE'),
      'references',has_table_privilege('service_role', 'public.service_requests', 'REFERENCES'),
      'trigger',   has_table_privilege('service_role', 'public.service_requests', 'TRIGGER'),
      'maintain',  has_table_privilege('service_role', 'public.service_requests', 'MAINTAIN')
    ) AS val
  )
  SELECT jsonb_build_object(
    'table',        (SELECT val FROM tbl_meta),
    'columns',      (SELECT val FROM cols_meta),
    'policies',     (SELECT val FROM policies_meta),
    'table_acl',    (SELECT val FROM table_acl_meta),
    'column_acl',   (SELECT val FROM col_acl_meta),
    'functions',    (SELECT val FROM funcs_meta),
    'triggers',     (SELECT val FROM triggers_meta),
    'constraints',  (SELECT val FROM constraints_meta),
    'default_acls', (SELECT val FROM defacl_meta),
    'service_role', (SELECT val FROM service_role_meta)
  );
$fn$;

CREATE OR REPLACE PROCEDURE sec1rg0b1t_harness.save_snapshot(p_label text)
LANGUAGE plpgsql
AS $proc$
BEGIN
  INSERT INTO sec1rg0b1t_harness.snapshots (label, captured_at, payload)
  VALUES (p_label, now(), sec1rg0b1t_harness.capture_metadata_snapshot())
  ON CONFLICT (label) DO UPDATE
    SET captured_at = EXCLUDED.captured_at,
        payload = EXCLUDED.payload;
END;
$proc$;

CREATE OR REPLACE PROCEDURE sec1rg0b1t_harness.assert_exact_metadata_equal(
  p_label_a text,
  p_label_b text
)
LANGUAGE plpgsql
AS $proc$
DECLARE
  v_a jsonb;
  v_b jsonb;
  v_k text;
BEGIN
  SELECT payload INTO v_a FROM sec1rg0b1t_harness.snapshots WHERE label = p_label_a;
  SELECT payload INTO v_b FROM sec1rg0b1t_harness.snapshots WHERE label = p_label_b;

  IF v_a IS NULL OR v_b IS NULL THEN
    RAISE EXCEPTION 'HARNESS_ERR: Missing snapshot (% or %).', p_label_a, p_label_b;
  END IF;

  IF v_a IS DISTINCT FROM v_b THEN
    FOREACH v_k IN ARRAY ARRAY[
      'table','columns','policies','table_acl','column_acl',
      'functions','triggers','constraints','default_acls','service_role'
    ]
    LOOP
      IF (v_a -> v_k) IS DISTINCT FROM (v_b -> v_k) THEN
        RAISE EXCEPTION 'HARNESS_DIFF [% vs %] section % differs: A=% | B=%',
          p_label_a, p_label_b, v_k, (v_a -> v_k), (v_b -> v_k);
      END IF;
    END LOOP;
    RAISE EXCEPTION 'HARNESS_DIFF [% vs %]: snapshots differ.', p_label_a, p_label_b;
  END IF;

  RAISE NOTICE 'HARNESS_EQUALITY_PASS: % == % (md5=%)', p_label_a, p_label_b, md5(v_a::text);
END;
$proc$;

-- -----------------------------------------------------------------------------
-- 2. T14 BEFORE/AFTER strict scoped-diff assertion
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sec1rg0b1t_harness.assert_t14_before_after_diff(
  p_before text,
  p_after text
)
LANGUAGE plpgsql
AS $proc$
DECLARE
  v_b jsonb;
  v_a jsonb;
  v_k text;
  v_b_preserved_pols jsonb;
  v_a_preserved_pols jsonb;
  v_b_non_ins_acl jsonb;
  v_a_non_ins_acl jsonb;
  v_a_ins_tbl_acl jsonb;
  v_a_ins_col_acl jsonb;
  v_expected_col_acl jsonb;
BEGIN
  SELECT payload INTO v_b FROM sec1rg0b1t_harness.snapshots WHERE label = p_before;
  SELECT payload INTO v_a FROM sec1rg0b1t_harness.snapshots WHERE label = p_after;

  IF v_b IS NULL OR v_a IS NULL THEN
    RAISE EXCEPTION 'T14_FAIL: Missing before/after snapshot.';
  END IF;

  -- Sections that MUST be 100% identical
  FOREACH v_k IN ARRAY ARRAY[
    'table', 'columns', 'functions', 'triggers', 'constraints', 'default_acls', 'service_role'
  ]
  LOOP
    IF (v_b -> v_k) IS DISTINCT FROM (v_a -> v_k) THEN
      RAISE EXCEPTION 'T14_FAIL: Out-of-scope section "%" changed! BEFORE=% | AFTER=%',
        v_k, (v_b -> v_k), (v_a -> v_k);
    END IF;
  END LOOP;

  -- Preserved policies (everything except service_requests_owner_insert) MUST be identical
  SELECT COALESCE(jsonb_agg(p ORDER BY p->>'policyname'), '[]'::jsonb)
  INTO v_b_preserved_pols
  FROM jsonb_array_elements(v_b -> 'policies') p
  WHERE p->>'policyname' <> 'service_requests_owner_insert';

  SELECT COALESCE(jsonb_agg(p ORDER BY p->>'policyname'), '[]'::jsonb)
  INTO v_a_preserved_pols
  FROM jsonb_array_elements(v_a -> 'policies') p
  WHERE p->>'policyname' <> 'service_requests_owner_insert';

  IF v_b_preserved_pols IS DISTINCT FROM v_a_preserved_pols THEN
    RAISE EXCEPTION 'T14_FAIL: Preserved policies changed! BEFORE=% | AFTER=%',
      v_b_preserved_pols, v_a_preserved_pols;
  END IF;

  -- Non-INSERT table ACL entries MUST be 100% identical (including grantors & grant options)
  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'grantor', x->>'grantee', x->>'privilege_type'), '[]'::jsonb)
  INTO v_b_non_ins_acl
  FROM jsonb_array_elements(v_b -> 'table_acl') x
  WHERE NOT (x->>'grantee' IN ('anon', 'authenticated') AND x->>'privilege_type' = 'INSERT');

  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'grantor', x->>'grantee', x->>'privilege_type'), '[]'::jsonb)
  INTO v_a_non_ins_acl
  FROM jsonb_array_elements(v_a -> 'table_acl') x
  WHERE NOT (x->>'grantee' IN ('anon', 'authenticated') AND x->>'privilege_type' = 'INSERT');

  IF v_b_non_ins_acl IS DISTINCT FROM v_a_non_ins_acl THEN
    RAISE EXCEPTION 'T14_FAIL: Non-target table ACLs changed! BEFORE=% | AFTER=%',
      v_b_non_ins_acl, v_a_non_ins_acl;
  END IF;

  -- Target table-level INSERT ACLs for anon/authenticated MUST be empty AFTER
  SELECT COALESCE(jsonb_agg(x), '[]'::jsonb)
  INTO v_a_ins_tbl_acl
  FROM jsonb_array_elements(v_a -> 'table_acl') x
  WHERE x->>'grantee' IN ('anon', 'authenticated') AND x->>'privilege_type' = 'INSERT';

  IF v_a_ins_tbl_acl <> '[]'::jsonb THEN
    RAISE EXCEPTION 'T14_FAIL: Unexpected remaining table-level INSERT ACL for client roles: %', v_a_ins_tbl_acl;
  END IF;

  -- Column-level ACL AFTER MUST match EXACTLY the 6 allowlisted columns for authenticated (grantor=postgres, is_grantable=false)
  v_expected_col_acl := (
    SELECT jsonb_agg(
      jsonb_build_object(
        'column_name', col_name,
        'grantor', 'postgres',
        'grantee', 'authenticated',
        'privilege_type', 'INSERT',
        'is_grantable', false
      )
      ORDER BY col_name
    )
    FROM unnest(ARRAY['company_id','industry','proposed_service','reason','status','user_id']) AS col_name
  );

  v_a_ins_col_acl := v_a -> 'column_acl';
  IF v_a_ins_col_acl IS DISTINCT FROM v_expected_col_acl THEN
    RAISE EXCEPTION 'T14_FAIL: Column ACL mismatch! EXPECTED=% | ACTUAL=%',
      v_expected_col_acl, v_a_ins_col_acl;
  END IF;

  RAISE NOTICE 'T14_PASS: Only service_requests_owner_insert policy and client INSERT ACLs changed; all preserved policies, ACLs, grantors, functions, triggers, constraints, default_acls, and service_role intact.';
END;
$proc$;

-- -----------------------------------------------------------------------------
-- 3. Complete executable authorization runtime suite (T1–T13 + empty auth.uid())
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sec1rg0b1t_harness.run_authorization_suite()
LANGUAGE plpgsql
AS $proc$
DECLARE
  c_user_a constant uuid := '11111111-1111-4111-8111-111111111111';
  c_user_b constant uuid := '22222222-2222-4222-8222-222222222222';
  c_admin  constant uuid := '99999999-9999-4999-8999-999999999999';
  c_comp_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  c_comp_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  c_req_a  constant uuid := 'c1111111-1111-4111-8111-111111111111';
  c_req_b  constant uuid := 'c2222222-2222-4222-8222-222222222222';
  c_req_a_null constant uuid := 'c3333333-3333-4333-8333-333333333333';

  v_ctx_user text;
  v_ctx_uid uuid;
  v_ctx_admin boolean;
  v_sqlstate text;
  v_sqlerrm text;
  v_rows integer;
  v_inserted_id uuid;
  v_inserted_status text;
  v_handled_at timestamptz;
  v_handled_by uuid;
  v_note text;
  v_updated_before timestamptz;
  v_updated_after timestamptz;
  v_tx_now timestamptz;
  v_cnt integer;
  v_rows2 integer;
  v_failed integer := 0;
BEGIN
  PERFORM set_config('lc_messages', 'C', true);
  TRUNCATE sec1rg0b1t_harness.test_results;

  -- =========================================================================
  -- T1: Anon cannot INSERT
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', 'anon', true);

    v_ctx_user := current_user;
    v_ctx_uid := auth.uid();
    v_ctx_admin := public.is_admin();

    IF v_ctx_user <> 'anon' OR v_ctx_uid IS NOT NULL OR v_ctx_admin IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'CTX_MISMATCH: user=%, uid=%, is_admin=%', v_ctx_user, v_ctx_uid, v_ctx_admin;
    END IF;

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, c_comp_a, 'CNC', 'Anon attempt', 'Should fail', 'pending');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T1', 'anon INSERT', 'SQLSTATE 42501', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'anon inserted row');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T1', 'anon INSERT', 'SQLSTATE 42501 (ACL permission denied)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS',
                format('ctx(user=%s, uid=%s, is_admin=%s)', v_ctx_user, COALESCE(v_ctx_uid::text,'NULL'), v_ctx_admin));
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T1', 'anon INSERT', 'SQLSTATE 42501 (ACL permission denied)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T1', 'anon INSERT', 'SQLSTATE 42501', 'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T1b: authenticated with EMPTY auth.uid() cannot INSERT
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

    v_ctx_user := current_user;
    v_ctx_uid := auth.uid();
    v_ctx_admin := public.is_admin();

    IF v_ctx_user <> 'authenticated' OR v_ctx_uid IS NOT NULL OR v_ctx_admin IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'CTX_MISMATCH: user=%, uid=%, is_admin=%', v_ctx_user, v_ctx_uid, v_ctx_admin;
    END IF;

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, c_comp_a, 'CNC', 'Empty uid attempt', 'Should fail', 'pending');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T1b', 'authenticated empty auth.uid() INSERT', 'SQLSTATE 42501 (RLS)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'empty uid inserted row');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%row-level security policy%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T1b', 'authenticated empty auth.uid() INSERT', 'SQLSTATE 42501 (RLS)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS',
                format('ctx(user=%s, uid=%s, is_admin=%s)', v_ctx_user, COALESCE(v_ctx_uid::text,'NULL'), v_ctx_admin));
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T1b', 'authenticated empty auth.uid() INSERT', 'SQLSTATE 42501 (RLS)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T1b', 'authenticated empty auth.uid() INSERT', 'SQLSTATE 42501 (RLS)', 'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T2: User A inserts for own company with explicit 6-column form payload (status='pending')
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

    v_ctx_user := current_user;
    v_ctx_uid := auth.uid();
    v_ctx_admin := public.is_admin();

    IF v_ctx_user <> 'authenticated' OR v_ctx_uid IS DISTINCT FROM c_user_a OR v_ctx_admin IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'CTX_MISMATCH: user=%, uid=%, is_admin=%', v_ctx_user, v_ctx_uid, v_ctx_admin;
    END IF;

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, c_comp_a, 'Obróbka CNC', 'T2 Explicit Pending', 'Form payload test', 'pending')
    RETURNING id, status, admin_handled_at, admin_handled_by, admin_response_note
    INTO v_inserted_id, v_inserted_status, v_handled_at, v_handled_by, v_note;
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RESET ROLE;
    IF v_rows = 1 AND v_inserted_id IS NOT NULL AND v_inserted_status = 'pending'
       AND v_handled_at IS NULL AND v_handled_by IS NULL AND v_note IS NULL
    THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T2', 'User A own company 6-col INSERT (explicit pending)', 'ROW_COUNT=1, status=pending, admin_handled_* IS NULL',
              format('ROW_COUNT=%s, status=%s', v_rows, v_inserted_status), '', 'PASS',
              format('ctx(user=%s, uid=%s, is_admin=%s), id=%s', v_ctx_user, v_ctx_uid, v_ctx_admin, v_inserted_id));
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T2', 'User A own company 6-col INSERT (explicit pending)', 'ROW_COUNT=1, status=pending',
              format('ROW_COUNT=%s, status=%s', v_rows, v_inserted_status), '', 'FAIL', 'Unexpected row state');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T2', 'User A own company 6-col INSERT (explicit pending)', 'PASS', 'ERROR: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T3: User A inserts omitting status -> DEFAULT sets 'pending'
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

    v_ctx_user := current_user;
    v_ctx_uid := auth.uid();
    v_ctx_admin := public.is_admin();

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason)
    VALUES (c_user_a, c_comp_a, 'Obróbka CNC', 'T3 Default Pending', NULL)
    RETURNING id, status INTO v_inserted_id, v_inserted_status;
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RESET ROLE;
    IF v_rows = 1 AND v_inserted_status = 'pending' THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T3', 'User A 5-col INSERT (DEFAULT pending)', 'ROW_COUNT=1, status=pending',
              format('ROW_COUNT=%s, status=%s', v_rows, v_inserted_status), '', 'PASS',
              format('ctx(user=%s, uid=%s, is_admin=%s), id=%s', v_ctx_user, v_ctx_uid, v_ctx_admin, v_inserted_id));
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T3', 'User A 5-col INSERT (DEFAULT pending)', 'ROW_COUNT=1, status=pending',
              format('ROW_COUNT=%s, status=%s', v_rows, v_inserted_status), '', 'FAIL', 'Unexpected default status');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T3', 'User A 5-col INSERT (DEFAULT pending)', 'PASS', 'ERROR: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T4: User A cannot assign request to Company B
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, c_comp_b, 'CNC', 'T4 Foreign Company', 'Spoof company B', 'pending');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T4', 'User A -> Company B INSERT', 'SQLSTATE 42501 (RLS)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'company B spoof allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%row-level security policy%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T4', 'User A -> Company B INSERT', 'SQLSTATE 42501 (RLS)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T4', 'User A -> Company B INSERT', 'SQLSTATE 42501 (RLS)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T4', 'User A -> Company B INSERT', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T5: User A cannot specify User B as user_id
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_b, c_comp_a, 'CNC', 'T5 Spoof User B', 'Spoof user_id', 'pending');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T5', 'User A -> user_id=User B INSERT', 'SQLSTATE 42501 (RLS)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'user_id spoof allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%row-level security policy%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T5', 'User A -> user_id=User B INSERT', 'SQLSTATE 42501 (RLS)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T5', 'User A -> user_id=User B INSERT', 'SQLSTATE 42501 (RLS)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T5', 'User A -> user_id=User B INSERT', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T6: User A cannot INSERT with company_id = NULL
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, NULL, 'CNC', 'T6 Null Company', 'Null company_id', 'pending');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T6', 'User A company_id=NULL INSERT', 'SQLSTATE 42501 (RLS)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'NULL company_id allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%row-level security policy%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T6', 'User A company_id=NULL INSERT', 'SQLSTATE 42501 (RLS)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T6', 'User A company_id=NULL INSERT', 'SQLSTATE 42501 (RLS)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T6', 'User A company_id=NULL INSERT', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T7a: User A cannot INSERT with status = 'approved'
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T7a Self Approve', 'Spoof approved', 'approved');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T7a', 'User A status=approved INSERT', 'SQLSTATE 42501 (RLS)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'approved allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%row-level security policy%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T7a', 'User A status=approved INSERT', 'SQLSTATE 42501 (RLS)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T7a', 'User A status=approved INSERT', 'SQLSTATE 42501 (RLS)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T7a', 'User A status=approved INSERT', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T7b: User A cannot INSERT with status = 'rejected'
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T7b Self Reject', 'Spoof rejected', 'rejected');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T7b', 'User A status=rejected INSERT', 'SQLSTATE 42501 (RLS)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'rejected allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%row-level security policy%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T7b', 'User A status=rejected INSERT', 'SQLSTATE 42501 (RLS)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T7b', 'User A status=rejected INSERT', 'SQLSTATE 42501 (RLS)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T7b', 'User A status=rejected INSERT', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T8a–T8c: User A cannot populate admin_handled_at, admin_handled_by, admin_response_note
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status, admin_handled_at)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T8a', 'x', 'pending', now());

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T8a', 'User A INSERT admin_handled_at', 'SQLSTATE 42501 (ACL)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'admin_handled_at allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8a', 'User A INSERT admin_handled_at', 'SQLSTATE 42501 (ACL)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8a', 'User A INSERT admin_handled_at', 'SQLSTATE 42501 (ACL)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T8a', 'User A INSERT admin_handled_at', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status, admin_handled_by)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T8b', 'x', 'pending', c_user_a);

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T8b', 'User A INSERT admin_handled_by', 'SQLSTATE 42501 (ACL)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'admin_handled_by allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8b', 'User A INSERT admin_handled_by', 'SQLSTATE 42501 (ACL)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8b', 'User A INSERT admin_handled_by', 'SQLSTATE 42501 (ACL)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T8b', 'User A INSERT admin_handled_by', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status, admin_response_note)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T8c', 'x', 'pending', 'forged note');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T8c', 'User A INSERT admin_response_note', 'SQLSTATE 42501 (ACL)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'admin_response_note allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8c', 'User A INSERT admin_response_note', 'SQLSTATE 42501 (ACL)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8c', 'User A INSERT admin_response_note', 'SQLSTATE 42501 (ACL)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T8c', 'User A INSERT admin_response_note', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T8d–T8f: User A cannot explicitly set id, created_at, or updated_at on INSERT
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (id, user_id, company_id, industry, proposed_service, reason, status)
    VALUES ('d1111111-1111-4111-8111-111111111111', c_user_a, c_comp_a, 'CNC', 'T8d', 'x', 'pending');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T8d', 'User A INSERT explicit id', 'SQLSTATE 42501 (ACL)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'explicit id allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8d', 'User A INSERT explicit id', 'SQLSTATE 42501 (ACL)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8d', 'User A INSERT explicit id', 'SQLSTATE 42501 (ACL)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T8d', 'User A INSERT explicit id', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status, created_at)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T8e', 'x', 'pending', now() - interval '10 days');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T8e', 'User A INSERT explicit created_at', 'SQLSTATE 42501 (ACL)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'explicit created_at allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8e', 'User A INSERT explicit created_at', 'SQLSTATE 42501 (ACL)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8e', 'User A INSERT explicit created_at', 'SQLSTATE 42501 (ACL)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T8e', 'User A INSERT explicit created_at', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    INSERT INTO public.service_requests (user_id, company_id, industry, proposed_service, reason, status, updated_at)
    VALUES (c_user_a, c_comp_a, 'CNC', 'T8f', 'x', 'pending', now() - interval '10 days');

    RESET ROLE;
    INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('T8f', 'User A INSERT explicit updated_at', 'SQLSTATE 42501 (ACL)', 'UNEXPECTED INSERT SUCCEEDED', '', 'FAIL', 'explicit updated_at allowed');
    v_failed := v_failed + 1;
  EXCEPTION
    WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      IF v_sqlstate = '42501' AND v_sqlerrm ILIKE '%permission denied%' THEN
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8f', 'User A INSERT explicit updated_at', 'SQLSTATE 42501 (ACL)', 'Denied: ' || v_sqlerrm, v_sqlstate, 'PASS', v_sqlerrm);
      ELSE
        INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
        VALUES ('T8f', 'User A INSERT explicit updated_at', 'SQLSTATE 42501 (ACL)', 'Wrong 42501 reason: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
        v_failed := v_failed + 1;
      END IF;
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T8f', 'User A INSERT explicit updated_at', 'SQLSTATE 42501', 'Unexpected: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T9a & T9b: User A cannot UPDATE status or DELETE own request (0 rows via RLS)
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    UPDATE public.service_requests SET status = 'approved' WHERE id = c_req_a;
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RESET ROLE;
    SELECT status INTO v_inserted_status FROM public.service_requests WHERE id = c_req_a;
    IF v_rows = 0 AND v_inserted_status = 'pending' THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T9a', 'User A UPDATE own status', 'ROW_COUNT=0 (RLS filter), status remains pending',
              format('ROW_COUNT=%s, status=%s', v_rows, v_inserted_status), '', 'PASS', 'RLS blocked UPDATE cleanly');
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T9a', 'User A UPDATE own status', 'ROW_COUNT=0, status=pending',
              format('ROW_COUNT=%s, status=%s', v_rows, v_inserted_status), '', 'FAIL', 'User A modified status');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T9a', 'User A UPDATE own status', 'ROW_COUNT=0 (RLS filter), status remains pending',
              'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    DELETE FROM public.service_requests WHERE id = c_req_a;
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RESET ROLE;
    SELECT count(*) INTO v_cnt FROM public.service_requests WHERE id = c_req_a;
    IF v_rows = 0 AND v_cnt = 1 THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T9b', 'User A DELETE own request', 'ROW_COUNT=0 (RLS filter), row preserved',
              format('ROW_COUNT=%s, still_exists=%s', v_rows, v_cnt), '', 'PASS', 'RLS blocked DELETE cleanly');
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T9b', 'User A DELETE own request', 'ROW_COUNT=0, still_exists=1',
              format('ROW_COUNT=%s, still_exists=%s', v_rows, v_cnt), '', 'FAIL', 'User A deleted request');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T9b', 'User A DELETE own request', 'ROW_COUNT=0 (RLS filter), row preserved',
              'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T10: Owner reads own requests (including historical NULL company_id row)
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    SELECT count(*) INTO v_cnt
    FROM public.service_requests
    WHERE id IN (c_req_a, c_req_a_null);

    RESET ROLE;
    IF v_cnt = 2 THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T10', 'Owner A SELECT own requests (incl. historical NULL company_id)', 'count=2',
              format('count=%s', v_cnt), '', 'PASS', 'Owner SELECT works for both standard and NULL company_id rows');
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T10', 'Owner A SELECT own requests', 'count=2', format('count=%s', v_cnt), '', 'FAIL', 'Missing owner rows');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T10', 'Owner A SELECT own requests (incl. historical NULL company_id)', 'count=2',
              'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T11: User A cannot read User B requests
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    SELECT count(*) INTO v_cnt
    FROM public.service_requests
    WHERE id = c_req_b;

    RESET ROLE;
    IF v_cnt = 0 THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T11', 'User A SELECT User B request', 'count=0', format('count=%s', v_cnt), '', 'PASS', 'Cross-tenant SELECT blocked by RLS');
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T11', 'User A SELECT User B request', 'count=0', format('count=%s', v_cnt), '', 'FAIL', 'Cross-tenant leak');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T11', 'User A SELECT User B request', 'count=0',
              'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T12: Admin reads & moderates requests of BOTH users (authenticated + is_admin())
  --      Proves BEFORE UPDATE trigger set_updated_at() advances updated_at
  --      strictly from fixture historical timestamp (now() - 2h) to tx now().
  -- =========================================================================
  BEGIN
    v_tx_now := now();
    SELECT updated_at INTO v_updated_before FROM public.service_requests WHERE id = c_req_a;

    IF v_updated_before IS NULL OR v_updated_before >= v_tx_now - interval '1 hour' THEN
      RAISE EXCEPTION 'T12_FIXTURE_PRECONDITION_FAIL: updated_before (%) must be >1h older than tx now() (%)',
        v_updated_before, v_tx_now;
    END IF;

    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_admin, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_admin::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

    v_ctx_user := current_user;
    v_ctx_uid := auth.uid();
    v_ctx_admin := public.is_admin();

    IF v_ctx_user <> 'authenticated' OR v_ctx_uid IS DISTINCT FROM c_admin OR v_ctx_admin IS DISTINCT FROM true THEN
      RESET ROLE;
      RAISE EXCEPTION 'T12_CTX_MISMATCH: user=%, uid=%, is_admin=%', v_ctx_user, v_ctx_uid, v_ctx_admin;
    END IF;

    SELECT count(*) INTO v_cnt
    FROM public.service_requests
    WHERE id IN (c_req_a, c_req_b, c_req_a_null);

    UPDATE public.service_requests
    SET status = 'approved',
        admin_handled_at = now(),
        admin_handled_by = c_admin,
        admin_response_note = 'T12 admin approved'
    WHERE id = c_req_a;
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    UPDATE public.service_requests
    SET status = 'rejected'
    WHERE id = c_req_b;
    GET DIAGNOSTICS v_rows2 = ROW_COUNT;
    v_rows := v_rows + v_rows2;

    RESET ROLE;
    SELECT updated_at INTO v_updated_after FROM public.service_requests WHERE id = c_req_a;

    IF v_cnt = 3
       AND v_rows = 2
       AND v_updated_after > v_updated_before
       AND v_updated_after = v_tx_now
    THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T12', 'Admin SELECT + moderate User A & User B', 'select=3, moderated=2, updated_at triggered strictly (> before, = tx now)',
              format('select=%s, moderated=%s, updated_after=%s', v_cnt, v_rows, v_updated_after), '', 'PASS',
              format('ctx(user=%s, uid=%s, is_admin=%s), updated_before=%s, updated_after=%s, tx_now=%s',
                     v_ctx_user, v_ctx_uid, v_ctx_admin, v_updated_before, v_updated_after, v_tx_now));
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T12', 'Admin SELECT + moderate User A & User B', 'select=3, moderated=2, updated_at > before and = tx now',
              format('select=%s, moderated=%s, updated_before=%s, updated_after=%s, tx_now=%s',
                     v_cnt, v_rows, v_updated_before, v_updated_after, v_tx_now), '', 'FAIL',
              'Admin moderation or updated_at trigger regression');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T12', 'Admin SELECT + moderate User A & User B', 'select=3, moderated=2, updated_at triggered',
              'Unexpected error: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  -- =========================================================================
  -- T13: service_role retains full CRUD including moderation fields
  -- =========================================================================
  BEGIN
    SET LOCAL ROLE service_role;
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', 'service_role', true);

    v_ctx_user := current_user;

    INSERT INTO public.service_requests (
      id, user_id, company_id, industry, proposed_service, reason, status,
      admin_handled_at, admin_handled_by, admin_response_note
    ) VALUES (
      'e1111111-1111-4111-8111-111111111111', c_user_b, c_comp_b, 'CNC',
      'T13 service_role', 'full CRUD', 'approved',
      now(), c_admin, 'service_role direct insert'
    );
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    SELECT count(*) INTO v_cnt FROM public.service_requests WHERE id = 'e1111111-1111-4111-8111-111111111111';

    UPDATE public.service_requests
    SET admin_response_note = 'service_role updated'
    WHERE id = 'e1111111-1111-4111-8111-111111111111';
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    DELETE FROM public.service_requests WHERE id = 'e1111111-1111-4111-8111-111111111111';
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RESET ROLE;
    IF v_ctx_user = 'service_role' AND v_cnt = 1 AND v_rows = 1 THEN
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T13', 'service_role full CRUD (incl. moderation cols)', 'INSERT/SELECT/UPDATE/DELETE all PASS',
              'Full CRUD PASS', '', 'PASS', format('ctx(user=%s)', v_ctx_user));
    ELSE
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T13', 'service_role full CRUD', 'PASS', format('user=%s cnt=%s rows=%s', v_ctx_user, v_cnt, v_rows), '', 'FAIL', 'Unexpected service_role result');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
      RESET ROLE;
      INSERT INTO sec1rg0b1t_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('T13', 'service_role full CRUD', 'PASS', 'ERROR: ' || v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
      v_failed := v_failed + 1;
  END;

  IF v_failed > 0 THEN
    RAISE WARNING 'AUTH_SUITE_FAILED: % test(s) failed in T1-T13 (diagnostics preserved in sec1rg0b1t_harness.test_results).', v_failed;
  ELSE
    RAISE NOTICE 'AUTH_SUITE_PASS: All T1-T13 (+ T1b empty auth.uid()) assertions passed.';
  END IF;
END;
$proc$;

CREATE OR REPLACE FUNCTION sec1rg0b1t_harness.export_test_results_json()
RETURNS text
LANGUAGE sql
STABLE
AS $fn$
  SELECT COALESCE(
    pg_catalog.json_agg(
      pg_catalog.json_build_object(
        'test_id',       t.test_id,
        'subcase',       t.subcase,
        'expected',      t.expected,
        'actual',        t.actual,
        'sqlstate_code', t.sqlstate_code,
        'status',        t.status,
        'evidence',      t.evidence
      )
      ORDER BY t.seq
    ),
    '[]'::json
  )::text
  FROM sec1rg0b1t_harness.test_results t;
$fn$;
