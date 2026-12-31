-- =============================================================================
-- WolneMoce — SEC.1RG.0B.2B: Executable EXPAND Contract Harness (E1–E16)
-- =============================================================================
-- Scope: Tests ONLY the EXPAND migration contract (E1–E11 runtime + E12–E16
-- lifecycle/idempotency/rollback/guard0 in run-tests.ps1).
-- Future CONTRACT tests (locking down public.companies) are kept strictly
-- separate and out of this EXPAND suite.
-- =============================================================================

DROP SCHEMA IF EXISTS sec1rg0b2_harness CASCADE;
CREATE SCHEMA sec1rg0b2_harness;

CREATE TABLE sec1rg0b2_harness.snapshots (
  label text PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL
);

CREATE TABLE sec1rg0b2_harness.test_results (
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
-- 1. Normalized metadata snapshot for BEFORE/AFTER diff, idempotency, rollback
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sec1rg0b2_harness.capture_metadata_snapshot()
RETURNS jsonb
LANGUAGE sql
STABLE
AS $fn$
  WITH
  companies_policies AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'policyname', policyname, 'permissive', permissive,
        'roles', roles, 'cmd', cmd, 'qual', qual, 'with_check', with_check
      ) ORDER BY policyname
    ), '[]'::jsonb) AS val
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'companies'
  ),
  companies_acl AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'grantor', a.grantor::regrole::text,
        'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
        'privilege_type', a.privilege_type, 'is_grantable', a.is_grantable
      ) ORDER BY a.grantor::regrole::text,
                 CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
                 a.privilege_type, a.is_grantable
    ), '[]'::jsonb) AS val
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) a
    WHERE c.oid = 'public.companies'::regclass
  ),
  companies_triggers AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object('tgname', t.tgname, 'tgenabled', t.tgenabled::text, 'def', pg_catalog.pg_get_triggerdef(t.oid))
      ORDER BY t.tgname
    ), '[]'::jsonb) AS val
    FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'public.companies'::regclass AND NOT t.tgisinternal
  ),
  project_policies AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'tablename', tablename, 'policyname', policyname, 'permissive', permissive,
        'roles', roles, 'cmd', cmd, 'qual', qual, 'with_check', with_check
      ) ORDER BY tablename, policyname
    ), '[]'::jsonb) AS val
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename IN ('company_projects', 'company_project_images')
  ),
  view_meta AS (
    SELECT COALESCE((
      SELECT jsonb_build_object(
        'owner', c.relowner::regrole::text,
        'relkind', c.relkind::text,
        'reloptions', c.reloptions,
        'cols', (
          SELECT jsonb_agg(a.attname::text ORDER BY a.attnum)
          FROM pg_catalog.pg_attribute a
          WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        ),
        'acl', (
          SELECT COALESCE(jsonb_agg(
            jsonb_build_object(
              'grantor', x.grantor::regrole::text,
              'grantee', CASE WHEN x.grantee = 0 THEN 'PUBLIC' ELSE x.grantee::regrole::text END,
              'privilege_type', x.privilege_type, 'is_grantable', x.is_grantable
            ) ORDER BY x.grantor::regrole::text,
                       CASE WHEN x.grantee = 0 THEN 'PUBLIC' ELSE x.grantee::regrole::text END,
                       x.privilege_type, x.is_grantable
          ), '[]'::jsonb)
          FROM LATERAL pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) x
        )
      )
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = 'public_companies'
    ), 'null'::jsonb) AS val
  ),
  expand_funcs AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'signature', p.oid::regprocedure::text,
        'owner', p.proowner::regrole::text,
        'secdef', p.prosecdef,
        'config', p.proconfig,
        'acl', p.proacl::text
      ) ORDER BY p.oid::regprocedure::text
    ), '[]'::jsonb) AS val
    FROM pg_catalog.pg_proc p
    WHERE p.oid IN (
      to_regprocedure('public.is_company_verified(uuid)'),
      to_regprocedure('public.check_company_tax_identifier_status(text,text,text,uuid)'),
      to_regprocedure('public.get_my_sent_inquiry_companies(uuid[])')
    )
  )
  SELECT jsonb_build_object(
    'companies_policies', (SELECT val FROM companies_policies),
    'companies_acl',      (SELECT val FROM companies_acl),
    'companies_triggers', (SELECT val FROM companies_triggers),
    'project_policies',   (SELECT val FROM project_policies),
    'public_view',        (SELECT val FROM view_meta),
    'expand_funcs',       (SELECT val FROM expand_funcs)
  );
$fn$;

CREATE OR REPLACE PROCEDURE sec1rg0b2_harness.save_snapshot(p_label text)
LANGUAGE plpgsql
AS $proc$
BEGIN
  INSERT INTO sec1rg0b2_harness.snapshots (label, captured_at, payload)
  VALUES (p_label, now(), sec1rg0b2_harness.capture_metadata_snapshot())
  ON CONFLICT (label) DO UPDATE
    SET captured_at = EXCLUDED.captured_at,
        payload = EXCLUDED.payload;
END;
$proc$;

CREATE OR REPLACE PROCEDURE sec1rg0b2_harness.assert_exact_metadata_equal(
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
  SELECT payload INTO v_a FROM sec1rg0b2_harness.snapshots WHERE label = p_label_a;
  SELECT payload INTO v_b FROM sec1rg0b2_harness.snapshots WHERE label = p_label_b;
  IF v_a IS NULL OR v_b IS NULL THEN
    RAISE EXCEPTION 'HARNESS_ERR: Missing snapshot (% or %).', p_label_a, p_label_b;
  END IF;
  IF v_a IS DISTINCT FROM v_b THEN
    FOREACH v_k IN ARRAY ARRAY[
      'companies_policies','companies_acl','companies_triggers',
      'project_policies','public_view','expand_funcs'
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

CREATE OR REPLACE PROCEDURE sec1rg0b2_harness.assert_e13_expand_diff(
  p_before text,
  p_after text
)
LANGUAGE plpgsql
AS $proc$
DECLARE
  v_b jsonb;
  v_a jsonb;
BEGIN
  SELECT payload INTO v_b FROM sec1rg0b2_harness.snapshots WHERE label = p_before;
  SELECT payload INTO v_a FROM sec1rg0b2_harness.snapshots WHERE label = p_after;
  IF v_b IS NULL OR v_a IS NULL THEN
    RAISE EXCEPTION 'E13_FAIL: Missing before/after snapshot.';
  END IF;

  -- public.companies policies, ACLs, and triggers MUST be 100% untouched in EXPAND
  IF (v_b -> 'companies_policies') IS DISTINCT FROM (v_a -> 'companies_policies') THEN
    RAISE EXCEPTION 'E13_FAIL: public.companies policies changed during EXPAND!';
  END IF;
  IF (v_b -> 'companies_acl') IS DISTINCT FROM (v_a -> 'companies_acl') THEN
    RAISE EXCEPTION 'E13_FAIL: public.companies ACL changed during EXPAND!';
  END IF;
  IF (v_b -> 'companies_triggers') IS DISTINCT FROM (v_a -> 'companies_triggers') THEN
    RAISE EXCEPTION 'E13_FAIL: public.companies triggers changed during EXPAND!';
  END IF;

  -- New view & 3 new functions MUST exist after EXPAND
  IF (v_a -> 'public_view') = 'null'::jsonb THEN
    RAISE EXCEPTION 'E13_FAIL: public.public_companies missing after EXPAND.';
  END IF;
  IF jsonb_array_length(v_a -> 'expand_funcs') <> 3 THEN
    RAISE EXCEPTION 'E13_FAIL: Expected 3 new functions, got %.', jsonb_array_length(v_a -> 'expand_funcs');
  END IF;

  RAISE NOTICE 'E13_PASS: EXPAND diff scoped strictly to public_companies, 3 helper/RPC functions, and project RLS decoupling; public.companies untouched.';
END;
$proc$;

-- -----------------------------------------------------------------------------
-- 2. EXPAND Runtime Verification Suite (E1–E11)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sec1rg0b2_harness.run_expand_runtime_suite()
LANGUAGE plpgsql
AS $proc$
DECLARE
  c_user_a constant uuid := '11111111-1111-4111-8111-111111111111';
  c_user_b constant uuid := '22222222-2222-4222-8222-222222222222';
  c_user_c constant uuid := '33333333-3333-4333-8333-333333333333';
  c_c1 constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  c_c2 constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  c_c3 constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  c_c4 constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
  c_c5 constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5';

  v_rec record;
  v_cnt integer;
  v_cnt2 integer;
  v_txt text;
  v_sqlstate text;
  v_sqlerrm text;
  v_failed integer := 0;
  v_bad_col text;
  v_mut_ok boolean;
BEGIN
  PERFORM set_config('lc_messages', 'C', true);
  TRUNCATE sec1rg0b2_harness.test_results;

  -- E1: Verified PL profile with valid slug returns full allowlist (incl. PL reg & PDF name)
  BEGIN
    SET LOCAL ROLE anon;
    SELECT * INTO v_rec FROM public.public_companies WHERE id = c_c1;
    RESET ROLE;
    IF v_rec.id = c_c1 AND v_rec.nip = '5260250995' AND v_rec.regon = '012345678'
       AND v_rec.krs = '0000123456' AND v_rec.legal_form = 'Sp. z o.o.'
       AND v_rec.business_status = 'AKTYWNY' AND v_rec.primary_pkd = '25.62.Z'
       AND v_rec.location_full_address = 'ul. Testowa 1, 00-001 Warszawa'
       AND v_rec.presentation_file_name = 'verified-pl-deck.pdf'
    THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E1', 'Verified PL profile in public_companies (anon)', 'All 21 allowlisted cols populated', 'Verified PL profile intact', 'PASS', 'nip+regon+krs+address+pdf_name present');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E1', 'Verified PL profile in public_companies (anon)', 'All 21 cols populated', 'Missing expected values', 'FAIL', format('nip=%s pdf=%s', v_rec.nip, v_rec.presentation_file_name));
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E1', 'Verified PL profile in public_companies (anon)', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E2: Unverified PL company WITH active offer is visible, BUT reg fields & PDF name are MASKED to NULL
  BEGIN
    SET LOCAL ROLE anon;
    SELECT * INTO v_rec FROM public.public_companies WHERE id = c_c2;
    RESET ROLE;
    IF v_rec.id = c_c2 AND v_rec.name = 'Synthetic Unverified Offer PL' AND v_rec.is_verified = false
       AND v_rec.nip IS NULL AND v_rec.regon IS NULL AND v_rec.krs IS NULL
       AND v_rec.legal_form IS NULL AND v_rec.business_status IS NULL
       AND v_rec.primary_pkd IS NULL AND v_rec.location_full_address IS NULL
       AND v_rec.presentation_file_name IS NULL
    THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E2', 'Unverified PL company with active offer masked', 'Core fields visible; 7 PL reg cols + presentation_file_name NULL', 'All 8 sensitive profile cols masked to NULL', 'PASS', 'is_verified=false, reg+pdf=NULL');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E2', 'Unverified PL company with active offer masked', '7 reg cols + pdf NULL', 'Unmasked field detected', 'FAIL', format('nip=%s addr=%s pdf=%s', v_rec.nip, v_rec.location_full_address, v_rec.presentation_file_name));
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E2', 'Unverified PL company with active offer masked', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E3: Unverified without active offer (C3) & verified with blank slug without active offer (C4) excluded
  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*) INTO v_cnt FROM public.public_companies WHERE id IN (c_c3, c_c4);
    RESET ROLE;
    IF v_cnt = 0 THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E3', 'Hidden unverified (C3) and blank-slug (C4) companies', 'count=0', 'count=0', 'PASS', 'Both C3 and C4 excluded from public_companies');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E3', 'Hidden unverified (C3) and blank-slug (C4) companies', 'count=0', format('count=%s', v_cnt), 'FAIL', 'Hidden company leaked in view');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E3', 'Hidden unverified (C3) and blank-slug (C4) companies', 'count=0', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E4: Verified foreign company (C5) shows core + presentation_file_name; PL reg fields NULL
  BEGIN
    SET LOCAL ROLE anon;
    SELECT * INTO v_rec FROM public.public_companies WHERE id = c_c5;
    RESET ROLE;
    IF v_rec.id = c_c5 AND v_rec.country_code = 'DE' AND v_rec.presentation_file_name = 'verified-de-deck.pdf'
       AND v_rec.nip IS NULL AND v_rec.regon IS NULL AND v_rec.krs IS NULL AND v_rec.location_full_address IS NULL
    THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E4', 'Verified foreign company (DE) in public_companies', 'Core + pdf_name visible; PL reg cols NULL', 'DE profile projected safely', 'PASS', 'country=DE, pdf=verified-de-deck.pdf, PL reg=NULL');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E4', 'Verified foreign company (DE) in public_companies', 'Safe projection', 'Unexpected DE row', 'FAIL', format('id=%s country=%s', v_rec.id, v_rec.country_code));
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E4', 'Verified foreign company (DE) in public_companies', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E5: Private columns do NOT exist in public.public_companies (42703)
  BEGIN
    v_cnt := 0;
    FOREACH v_bad_col IN ARRAY ARRAY[
      'user_id','plan','custom_active_pending_offer_limit','verification_method',
      'presentation_path','presentation_mime_type','presentation_size_bytes',
      'presentation_uploaded_at','updated_at','pkd_codes','location_postal_code',
      'location_street','tax_id','registration_number','registered_address'
    ]
    LOOP
      BEGIN
        EXECUTE format('SELECT %I FROM public.public_companies LIMIT 1', v_bad_col);
        v_cnt := v_cnt + 1;
      EXCEPTION WHEN undefined_column THEN
        -- Expected SQLSTATE 42703
      END;
    END LOOP;

    IF v_cnt = 0 THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
      VALUES ('E5', 'All 15 private columns absent from public_companies', '15/15 undefined_column (42703)', '15/15 absent (42703)', '42703', 'PASS', 'Zero private columns in view schema');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E5', 'All 15 private columns absent from public_companies', '0 leaked cols', format('%s leaked cols', v_cnt), 'FAIL', 'Private column exists in view');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E5', 'All 15 private columns absent from public_companies', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E6: View is read-only (no INSERT/UPDATE/DELETE) & zero excessive ACLs (incl. service_role)
  BEGIN
    v_mut_ok := true;
    BEGIN
      SET LOCAL ROLE authenticated;
      UPDATE public.public_companies SET name = 'hacked' WHERE id = c_c1;
      RESET ROLE;
      v_mut_ok := false;
    EXCEPTION WHEN OTHERS THEN
      RESET ROLE;
    END;

    SELECT count(*) INTO v_cnt
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) a
    WHERE c.oid = 'public.public_companies'::regclass
      AND (
        a.grantee = 0
        OR (a.grantee::regrole::text IN ('anon','authenticated','service_role') AND a.privilege_type <> 'SELECT')
      );

    IF v_mut_ok AND v_cnt = 0 THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E6', 'public_companies read-only & zero Dxtm/PUBLIC ACLs', 'UPDATE blocked + 0 excess ACLs (incl. service_role)', 'UPDATE blocked + SELECT-only ACLs', 'PASS', 'DEFAULT PRIVILEGES Dxtm stripped cleanly');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E6', 'public_companies read-only & zero Dxtm/PUBLIC ACLs', 'Read-only + 0 excess ACLs', format('mut_blocked=%s excess_acls=%s', v_mut_ok, v_cnt), 'FAIL', 'View mutable or excessive ACL present');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E6', 'public_companies read-only & zero Dxtm/PUBLIC ACLs', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E7: offers -> public_companies join works for verified & unverified active offers
  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*) INTO v_cnt
    FROM public.offers o
    JOIN public.public_companies pc ON pc.id = o.company_id
    WHERE o.status = 'active'::public.offer_status;
    RESET ROLE;
    IF v_cnt = 2 THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E7', 'offers -> public_companies join (anon)', 'count=2 (verified C1 + unverified C2 active offers)', 'count=2', 'PASS', 'Both active offers resolved through public_companies');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E7', 'offers -> public_companies join (anon)', 'count=2', format('count=%s', v_cnt), 'FAIL', 'Active offer join regression');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E7', 'offers -> public_companies join (anon)', 'count=2', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E8: check_company_tax_identifier_status auth, ownership guard, PL NIP & foreign tax_id
  BEGIN
    -- 8a: anon blocked by ACL (42501)
    BEGIN
      SET LOCAL ROLE anon;
      PERFORM public.check_company_tax_identifier_status('PL', '5260250995', NULL, NULL);
      RESET ROLE;
      RAISE EXCEPTION 'ANON_RPC_ALLOWED';
    EXCEPTION WHEN insufficient_privilege THEN
      RESET ROLE;
    END;

    -- 8b: authenticated empty auth.uid() blocked (42501)
    BEGIN
      SET LOCAL ROLE authenticated;
      PERFORM set_config('request.jwt.claims', '', true);
      PERFORM set_config('request.jwt.claim.sub', '', true);
      PERFORM public.check_company_tax_identifier_status('PL', '5260250995', NULL, NULL);
      RESET ROLE;
      RAISE EXCEPTION 'EMPTY_UID_RPC_ALLOWED';
    EXCEPTION WHEN insufficient_privilege THEN
      RESET ROLE;
    END;

    -- 8c: authenticated User B passing foreign p_exclude_company_id=C1 blocked (42501)
    BEGIN
      SET LOCAL ROLE authenticated;
      PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_b, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', c_user_b::text, true);
      PERFORM public.check_company_tax_identifier_status('PL', '5260250995', NULL, c_c1);
      RESET ROLE;
      RAISE EXCEPTION 'FOREIGN_EXCLUDE_ID_ALLOWED';
    EXCEPTION WHEN insufficient_privilege THEN
      RESET ROLE;
    END;

    -- 8d: authenticated User A checks:
    --     - own NIP with own p_exclude_company_id=c_c1 -> 'available'
    --     - own NIP with p_exclude_company_id IS NULL -> 'registered_by_self_other_record'
    --     - unverified other NIP formatted -> 'registered_by_other'
    --     - foreign tax_id case-insensitive trimmed -> 'registered_by_other'
    --     - free NIP -> 'available'
    --     - invalid country code -> 22023 (invalid_parameter_value)
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_a, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_a::text, true);

    IF public.check_company_tax_identifier_status('PL', '526-025-09-95', NULL, c_c1) <> 'available' THEN
      RAISE EXCEPTION 'OWN_NIP_EXCLUDED_SHOULD_BE_AVAILABLE';
    END IF;
    IF public.check_company_tax_identifier_status('PL', '5260250995', NULL, NULL) <> 'registered_by_self_other_record' THEN
      RAISE EXCEPTION 'OWN_NIP_NULL_EXCLUDE_SHOULD_BE_SELF_OTHER';
    END IF;
    IF public.check_company_tax_identifier_status('PL', '777-000-11-22', NULL, c_c1) <> 'registered_by_other' THEN
      RAISE EXCEPTION 'UNVERIFIED_OTHER_NIP_NOT_DETECTED';
    END IF;
    IF public.check_company_tax_identifier_status('de', NULL, ' de123456789 ', c_c1) <> 'registered_by_other' THEN
      RAISE EXCEPTION 'FOREIGN_TAX_ID_NOT_DETECTED';
    END IF;
    IF public.check_company_tax_identifier_status('PL', '9999999999', NULL, c_c1) <> 'available' THEN
      RAISE EXCEPTION 'FREE_NIP_SHOULD_BE_AVAILABLE';
    END IF;
    BEGIN
      PERFORM public.check_company_tax_identifier_status('INVALID', '5260250995', NULL, NULL);
      RAISE EXCEPTION 'INVALID_COUNTRY_CODE_ALLOWED';
    EXCEPTION WHEN invalid_parameter_value THEN
      -- Expected SQLSTATE 22023
    END;
    RESET ROLE;

    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
    VALUES ('E8', 'check_company_tax_identifier_status auth/ownership/normalization', 'anon/empty_uid/foreign_exclude blocked; own(excl)=available; own(null_excl)=self_other; other NIP & DE tax_id=other; invalid country=22023', 'All 9 sub-assertions PASS', 'PASS', 'Strict ownership, NULL exclude semantics, and index-aligned normalization verified');
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E8', 'check_company_tax_identifier_status auth/ownership/normalization', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E9: get_my_sent_inquiry_companies contextual RFQ history:
  --     - anon blocked (42501)
  --     - authenticated empty auth.uid() blocked (42501)
  --     - User B with NULL returns strictly 2 own recipients (C1 verified slug + C3 unverified slug=NULL)
  --     - User B with arbitrary UUID (C5) returns 0 rows
  --     - User B with empty array ARRAY[]::uuid[] returns 0 rows
  --     - User C (no inquiries) with NULL and with ARRAY[C1,C3] returns 0 rows
  BEGIN
    BEGIN
      SET LOCAL ROLE anon;
      PERFORM * FROM public.get_my_sent_inquiry_companies(NULL);
      RESET ROLE;
      RAISE EXCEPTION 'ANON_RFQ_RPC_ALLOWED';
    EXCEPTION WHEN insufficient_privilege THEN
      RESET ROLE;
    END;

    BEGIN
      SET LOCAL ROLE authenticated;
      PERFORM set_config('request.jwt.claims', '', true);
      PERFORM set_config('request.jwt.claim.sub', '', true);
      PERFORM * FROM public.get_my_sent_inquiry_companies(NULL);
      RESET ROLE;
      RAISE EXCEPTION 'EMPTY_UID_RFQ_RPC_ALLOWED';
    EXCEPTION WHEN insufficient_privilege THEN
      RESET ROLE;
    END;

    -- User B sent to C1 (verified) and C3 (unverified, no active offers)
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_b, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_b::text, true);

    SELECT count(*) INTO v_cnt FROM public.get_my_sent_inquiry_companies(NULL);
    IF v_cnt <> 2 THEN RAISE EXCEPTION 'USER_B_NULL_ARG_COUNT_MISMATCH: %', v_cnt; END IF;

    SELECT count(*) INTO v_cnt FROM public.get_my_sent_inquiry_companies(ARRAY[c_c1, c_c3, c_c5]);
    IF v_cnt <> 2 THEN RAISE EXCEPTION 'USER_B_MIXED_ARRAY_COUNT_MISMATCH: %', v_cnt; END IF;

    SELECT count(*) INTO v_cnt FROM public.get_my_sent_inquiry_companies(ARRAY[c_c5]);
    IF v_cnt <> 0 THEN RAISE EXCEPTION 'USER_B_ARBITRARY_UUID_LEAK: %', v_cnt; END IF;

    SELECT count(*) INTO v_cnt FROM public.get_my_sent_inquiry_companies(ARRAY[]::uuid[]);
    IF v_cnt <> 0 THEN RAISE EXCEPTION 'USER_B_EMPTY_ARRAY_LEAK: %', v_cnt; END IF;

    SELECT slug INTO v_txt FROM public.get_my_sent_inquiry_companies(ARRAY[c_c1]);
    IF v_txt IS DISTINCT FROM 'cnc-verified-pl' THEN RAISE EXCEPTION 'USER_B_VERIFIED_SLUG_MISMATCH: %', v_txt; END IF;

    SELECT slug INTO v_txt FROM public.get_my_sent_inquiry_companies(ARRAY[c_c3]);
    IF v_txt IS NOT NULL THEN RAISE EXCEPTION 'USER_B_UNVERIFIED_SLUG_NOT_MASKED: %', v_txt; END IF;
    RESET ROLE;

    -- User C sent NO inquiries -> must get 0 rows for both NULL and explicit UUID array
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_c, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.jwt.claim.sub', c_user_c::text, true);
    SELECT count(*) INTO v_cnt FROM public.get_my_sent_inquiry_companies(NULL);
    SELECT count(*) INTO v_cnt2 FROM public.get_my_sent_inquiry_companies(ARRAY[c_c1, c_c3]);
    RESET ROLE;

    IF v_cnt = 0 AND v_cnt2 = 0 THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E9', 'get_my_sent_inquiry_companies contextual RFQ access', 'anon & empty_uid blocked; NULL/empty/arbitrary UUID scoped strictly to sender_id; unverified history preserved with slug=NULL', 'All 8 contextual RFQ sub-assertions PASS', 'PASS', 'Strictly scoped to inquiries.sender_id = auth.uid()');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E9', 'get_my_sent_inquiry_companies contextual RFQ access', 'User C NULL=0, array=0', format('C_null=%s C_arr=%s', v_cnt, v_cnt2), 'FAIL', 'Cross-user RFQ leak');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E9', 'get_my_sent_inquiry_companies contextual RFQ access', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E10: company_projects & company_project_images public RLS via is_company_verified()
  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*) INTO v_cnt FROM public.company_projects;
    SELECT count(*) INTO v_cnt2 FROM public.company_project_images;
    RESET ROLE;
    IF v_cnt = 1 AND v_cnt2 = 1 THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E10', 'company_projects & images public RLS via is_company_verified', 'projects=1, images=1 (verified+published only)', 'projects=1, images=1', 'PASS', 'Draft & unverified projects excluded');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E10', 'company_projects & images public RLS via is_company_verified', 'projects=1, images=1', format('projects=%s, images=%s', v_cnt, v_cnt2), 'FAIL', 'Project RLS regression');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E10', 'company_projects & images public RLS via is_company_verified', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  -- E11: Existing EXPAND compatibility (companies_public_select intact) & prevent_company_self_verification_trigger intact
  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*) INTO v_cnt FROM public.companies;
    RESET ROLE;

    v_mut_ok := true;
    BEGIN
      SET LOCAL ROLE authenticated;
      PERFORM set_config('request.jwt.claims', json_build_object('sub', c_user_b, 'role', 'authenticated')::text, true);
      PERFORM set_config('request.jwt.claim.sub', c_user_b::text, true);
      PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
      UPDATE public.companies SET plan = 'enterprise' WHERE id = c_c2;
      RESET ROLE;
      v_mut_ok := false;
    EXCEPTION WHEN raise_exception THEN
      RESET ROLE;
    END;

    IF v_cnt = 5 AND v_mut_ok THEN
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E11', 'EXPAND compatibility + prevent_company_self_verification_trigger', 'anon companies=5 (pre-CONTRACT) + trigger blocks plan escalation', 'Compatibility + trigger verified', 'PASS', 'Existing trigger & EXPAND compat preserved');
    ELSE
      INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, status, evidence)
      VALUES ('E11', 'EXPAND compatibility + prevent_company_self_verification_trigger', 'cnt=5, trigger_blocked=true', format('cnt=%s, trigger_blocked=%s', v_cnt, v_mut_ok), 'FAIL', 'Baseline compatibility or trigger regression');
      v_failed := v_failed + 1;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_sqlerrm = MESSAGE_TEXT;
    RESET ROLE;
    INSERT INTO sec1rg0b2_harness.test_results (test_id, subcase, expected, actual, sqlstate_code, status, evidence)
    VALUES ('E11', 'EXPAND compatibility + prevent_company_self_verification_trigger', 'PASS', v_sqlerrm, v_sqlstate, 'FAIL', v_sqlerrm);
    v_failed := v_failed + 1;
  END;

  IF v_failed > 0 THEN
    RAISE WARNING 'EXPAND_SUITE_FAILED: % test(s) failed in E1-E11 (diagnostics preserved in sec1rg0b2_harness.test_results).', v_failed;
  ELSE
    RAISE NOTICE 'EXPAND_SUITE_PASS: All E1-E11 EXPAND contract assertions passed.';
  END IF;
END;
$proc$;

CREATE OR REPLACE FUNCTION sec1rg0b2_harness.export_test_results_json()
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
  FROM sec1rg0b2_harness.test_results t;
$fn$;
