-- SEC.2.1C.1a.1 — Runtime SQL Test Suite (executed in phase: :phase = before | after | rollback)
-- Note: SQL simulation of Google signup validates DB function logic & proof enforcement only;
--       it does NOT replace a full interactive Google OAuth E2E browser flow.

\set ON_ERROR_STOP on

SELECT pg_catalog.set_config('sec21c1a1.phase', :'phase', false) AS active_phase;

-- Ensure historical record seeded by fixture is ALWAYS intact
DO $$
DECLARE
  v_phase text := pg_catalog.current_setting('sec21c1a1.phase');
  v_row public.profiles%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  IF NOT FOUND
     OR v_row.utm_source IS DISTINCT FROM 'historical_src'
     OR v_row.utm_medium IS DISTINCT FROM 'historical_med'
     OR v_row.utm_campaign IS DISTINCT FROM 'historical_cmp'
     OR v_row.utm_content IS DISTINCT FROM 'historical_cnt'
     OR v_row.utm_captured_at IS NULL
     OR v_row.referral_source IS DISTINCT FROM 'recommendation' THEN
    RAISE EXCEPTION 'HIST_FAIL: historical profile row mutated or missing (%)', v_row;
  END IF;
  RAISE NOTICE 'PASS [HISTORICAL] historical row intact (phase=%)', v_phase;
END;
$$;

-- Phase-specific assertions inside a rolled-back transaction so test rows never pollute state
BEGIN;

DO $$
DECLARE
  v_phase text := pg_catalog.current_setting('sec21c1a1.phase');
  v_expect_utm boolean := (v_phase IN ('before', 'rollback'));
  v_u_email_utm uuid := gen_random_uuid();
  v_u_email_clean uuid := gen_random_uuid();
  v_u_ref_bad uuid := gen_random_uuid();
  v_u_ref_nonstr uuid := gen_random_uuid();
  v_u_name_fb uuid := gen_random_uuid();
  v_u_google_ok uuid := gen_random_uuid();
  v_u_google_bad uuid := gen_random_uuid();
  v_u_google_exp uuid := gen_random_uuid();
  v_proof_ok text := repeat('a', 64);
  v_proof_exp text := repeat('b', 64);
  v_proof_bad text := repeat('c', 64);
  v_ok boolean;
  v_row public.profiles%ROWTYPE;
BEGIN
  -- 1. Email signup WITH UTM + valid referral_source (whitespace/case normalization)
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (
    v_u_email_utm, 't-email-utm@example.test', '{"provider":"email"}'::jsonb,
    '{"full_name":"Email UTM","utm_source":"bypass_src","utm_medium":"cpc","utm_campaign":"camp1","utm_content":"ad1","referral_source":"  GOOGLE  "}'::jsonb
  );
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_email_utm;
  IF NOT FOUND OR v_row.role <> 'user' OR v_row.full_name <> 'Email UTM'
     OR v_row.referral_source IS DISTINCT FROM 'google'
     OR v_row.attribution_finalized_at IS NULL THEN
    RAISE EXCEPTION 'T1_FAIL: basic profile / referral_source failed: %', v_row;
  END IF;
  IF v_expect_utm THEN
    IF v_row.utm_source IS DISTINCT FROM 'bypass_src' OR v_row.utm_captured_at IS NULL THEN
      RAISE EXCEPTION 'T1_FAIL (phase=%): expected UTM to be copied, got %', v_phase, v_row.utm_source;
    END IF;
  ELSE
    IF v_row.utm_source IS NOT NULL OR v_row.utm_medium IS NOT NULL
       OR v_row.utm_campaign IS NOT NULL OR v_row.utm_content IS NOT NULL
       OR v_row.utm_captured_at IS NOT NULL THEN
      RAISE EXCEPTION 'T1_FAIL (phase=%): UTM leaked into profiles: %', v_phase, v_row;
    END IF;
  END IF;
  RAISE NOTICE 'PASS [T1] email signup + UTM + referral_source=google (phase=%)', v_phase;

  -- 2. Email signup WITHOUT UTM
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (
    v_u_email_clean, 't-email-clean@example.test', '{"provider":"email"}'::jsonb,
    '{"name":"Only Name Field"}'::jsonb
  );
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_email_clean;
  IF NOT FOUND OR v_row.full_name <> 'Only Name Field'
     OR v_row.utm_source IS NOT NULL OR v_row.utm_captured_at IS NOT NULL
     OR v_row.referral_source IS NOT NULL OR v_row.attribution_finalized_at IS NULL THEN
    RAISE EXCEPTION 'T2_FAIL: clean email signup failed: %', v_row;
  END IF;
  RAISE NOTICE 'PASS [T2] email signup without UTM + name fallback (phase=%)', v_phase;

  -- 3. Invalid / oversized (>120) / whitespace / angle-bracket referral_source -> NULL
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (
    v_u_ref_bad, 't-ref-bad@example.test', '{"provider":"email"}'::jsonb,
    jsonb_build_object('referral_source', '   <>   ' || repeat('x', 200))
  );
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_ref_bad;
  IF v_row.referral_source IS NOT NULL THEN
    RAISE EXCEPTION 'T3a_FAIL: invalid oversized referral_source should be NULL, got %', v_row.referral_source;
  END IF;

  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (
    v_u_ref_nonstr, 't-ref-nonstr@example.test', '{"provider":"email"}'::jsonb,
    '{"referral_source":12345}'::jsonb
  );
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_ref_nonstr;
  IF v_row.referral_source IS NOT NULL THEN
    RAISE EXCEPTION 'T3b_FAIL: non-string referral_source should be NULL, got %', v_row.referral_source;
  END IF;
  RAISE NOTICE 'PASS [T3] invalid/oversized/non-string referral_source -> NULL (phase=%)', v_phase;

  -- 4. full_name fallback to email local-part
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (v_u_name_fb, 'fallback.user@example.test', '{"provider":"email"}'::jsonb, '{}'::jsonb);
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_name_fb;
  IF NOT FOUND OR v_row.full_name <> 'fallback.user' THEN
    RAISE EXCEPTION 'T4_FAIL: email local-part fallback failed: %', v_row.full_name;
  END IF;
  RAISE NOTICE 'PASS [T4] profile creation + email local-part fallback (phase=%)', v_phase;

  -- 5. Google signup SQL simulation: valid proof
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (v_u_google_ok, 't-google-ok@example.test', '{"provider":"google"}'::jsonb, '{"full_name":"Google OK"}'::jsonb);
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_google_ok;
  IF v_row.attribution_finalized_at IS NOT NULL THEN
    RAISE EXCEPTION 'T5_FAIL: google profile should defer attribution_finalized_at';
  END IF;
  INSERT INTO private.google_signup_flow (user_id, proof_sha256, expires_at)
  VALUES (v_u_google_ok, pg_catalog.decode(v_proof_ok, 'hex'), clock_timestamp() + interval '5 minutes');

  SELECT public.finalize_google_signup_attribution(
    v_u_google_ok, v_proof_ok, 'g_utm_src', 'g_med', 'g_cmp', 'g_cnt', 'linkedin'
  ) INTO v_ok;
  IF v_ok IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'T5_FAIL: valid proof returned %', v_ok;
  END IF;
  SELECT * INTO v_row FROM public.profiles WHERE id = v_u_google_ok;
  IF v_row.referral_source IS DISTINCT FROM 'linkedin' OR v_row.attribution_finalized_at IS NULL THEN
    RAISE EXCEPTION 'T5_FAIL: referral_source/finalized missing: %', v_row;
  END IF;
  IF v_expect_utm THEN
    IF v_row.utm_source IS DISTINCT FROM 'g_utm_src' OR v_row.utm_captured_at IS NULL THEN
      RAISE EXCEPTION 'T5_FAIL (phase=%): expected Google UTM to be copied, got %', v_phase, v_row.utm_source;
    END IF;
  ELSE
    IF v_row.utm_source IS NOT NULL OR v_row.utm_medium IS NOT NULL
       OR v_row.utm_campaign IS NOT NULL OR v_row.utm_content IS NOT NULL
       OR v_row.utm_captured_at IS NOT NULL THEN
      RAISE EXCEPTION 'T5_FAIL (phase=%): Google UTM leaked: %', v_phase, v_row;
    END IF;
  END IF;

  -- Replay same proof -> must return false
  SELECT public.finalize_google_signup_attribution(
    v_u_google_ok, v_proof_ok, 'replay', 'replay', 'replay', 'replay', 'facebook'
  ) INTO v_ok;
  IF v_ok IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T6a_FAIL: replayed proof returned %', v_ok;
  END IF;
  RAISE NOTICE 'PASS [T5+T6a] google valid proof + replay rejected (phase=%)', v_phase;

  -- 6b. Invalid proof -> rejected
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (v_u_google_bad, 't-google-bad@example.test', '{"provider":"google"}'::jsonb, '{}'::jsonb);
  INSERT INTO private.google_signup_flow (user_id, proof_sha256, expires_at)
  VALUES (v_u_google_bad, pg_catalog.decode(v_proof_bad, 'hex'), clock_timestamp() + interval '5 minutes');

  SELECT public.finalize_google_signup_attribution(
    v_u_google_bad, 'not-a-hex-proof', 'x', 'x', 'x', 'x', 'facebook'
  ) INTO v_ok;
  IF v_ok IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T6b_FAIL: malformed proof returned %', v_ok;
  END IF;

  SELECT public.finalize_google_signup_attribution(
    v_u_google_bad, repeat('d', 64), 'x', 'x', 'x', 'x', 'facebook'
  ) INTO v_ok;
  IF v_ok IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T6c_FAIL: wrong proof hash returned %', v_ok;
  END IF;

  -- 6c. Expired proof -> rejected
  INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  VALUES (v_u_google_exp, 't-google-exp@example.test', '{"provider":"google"}'::jsonb, '{}'::jsonb);
  INSERT INTO private.google_signup_flow (user_id, proof_sha256, expires_at)
  VALUES (v_u_google_exp, pg_catalog.decode(v_proof_exp, 'hex'), clock_timestamp() - interval '1 second');

  SELECT public.finalize_google_signup_attribution(
    v_u_google_exp, v_proof_exp, 'x', 'x', 'x', 'x', 'facebook'
  ) INTO v_ok;
  IF v_ok IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T6d_FAIL: expired proof returned %', v_ok;
  END IF;
  RAISE NOTICE 'PASS [T6b-d] malformed, mismatched, and expired proofs rejected (phase=%)', v_phase;

  -- 7. Effective privileges including PUBLIC ACL (grantee = 0)
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS a
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('handle_new_user', 'finalize_google_signup_attribution', 'capture_google_profile_attribution')
      AND a.grantee = 0::oid AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'T7_FAIL: PUBLIC holds EXECUTE ACL';
  END IF;

  IF has_function_privilege('anon', 'public.handle_new_user()'::regprocedure, 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.handle_new_user()'::regprocedure, 'EXECUTE')
     OR has_function_privilege('service_role', 'public.handle_new_user()'::regprocedure, 'EXECUTE')
     OR has_function_privilege('anon', 'public.finalize_google_signup_attribution(uuid,text,text,text,text,text,text)'::regprocedure, 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.finalize_google_signup_attribution(uuid,text,text,text,text,text,text)'::regprocedure, 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.finalize_google_signup_attribution(uuid,text,text,text,text,text,text)'::regprocedure, 'EXECUTE') THEN
    RAISE EXCEPTION 'T7_FAIL: role EXECUTE privileges violated';
  END IF;
  RAISE NOTICE 'PASS [T7] PUBLIC/anon/authenticated/service_role privileges intact (phase=%)', v_phase;
END;
$$;

ROLLBACK;
