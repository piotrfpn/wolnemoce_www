-- BI.1C — Runtime SQL Security & Functional Tests (local PG17 ONLY)
\set ON_ERROR_STOP on

-- T1: anon CANNOT execute either RPC or touch referral columns
SET ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM public.get_my_referral_prompt_status();
    RAISE EXCEPTION 'T1a_FAIL: anon executed get_my_referral_prompt_status';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    PERFORM public.submit_my_referral_source('save', 'google');
    RAISE EXCEPTION 'T1b_FAIL: anon executed submit_my_referral_source';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RAISE NOTICE 'PASS [T1] anon blocked from BI.1C RPCs';
END;
$$;
RESET ROLE;

-- T2: authenticated user WITHOUT direct column grant uses RPCs safely
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', false);
DO $$
DECLARE v_res jsonb;
BEGIN
  -- User 1 already has referral_source='linkedin' -> should_show = false
  v_res := public.get_my_referral_prompt_status();
  IF (v_res ->> 'should_show')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T2a_FAIL: expected should_show=false, got %', v_res;
  END IF;

  -- Trying to overwrite existing declaration -> already_answered, no overwrite
  v_res := public.submit_my_referral_source('save', 'google');
  IF (v_res ->> 'status') IS DISTINCT FROM 'already_answered' THEN
    RAISE EXCEPTION 'T2b_FAIL: expected already_answered, got %', v_res;
  END IF;

  -- Trying to dismiss after answering -> already_answered
  v_res := public.submit_my_referral_source('dismiss', NULL);
  IF (v_res ->> 'status') IS DISTINCT FROM 'already_answered' THEN
    RAISE EXCEPTION 'T2c_FAIL: expected already_answered on dismiss, got %', v_res;
  END IF;

  -- Direct SELECT on referral_source must still fail
  BEGIN
    PERFORM referral_source FROM public.profiles WHERE id = '10000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'T2d_FAIL: authenticated directly selected referral_source';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RAISE NOTICE 'PASS [T2] existing declaration hidden, non-overwritable, direct grant denied';
END;
$$;

-- T3: User 2 without declaration -> should_show=true, invalid rejected, valid saved, idempotent, utm/finalized untouched
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', false);
DO $$
DECLARE v_res jsonb;
BEGIN
  v_res := public.get_my_referral_prompt_status();
  IF (v_res ->> 'should_show')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'T3a_FAIL: expected should_show=true, got %', v_res;
  END IF;

  -- Invalid action
  BEGIN
    PERFORM public.submit_my_referral_source('hack', 'google');
    RAISE EXCEPTION 'T3b_FAIL: invalid action accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  -- Invalid referral source
  BEGIN
    PERFORM public.submit_my_referral_source('save', 'tiktok');
    RAISE EXCEPTION 'T3c_FAIL: invalid referral_source accepted';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  -- Valid save
  v_res := public.submit_my_referral_source('save', '  GOOGLE  ');
  IF (v_res ->> 'status') IS DISTINCT FROM 'saved' THEN
    RAISE EXCEPTION 'T3d_FAIL: expected saved, got %', v_res;
  END IF;

  -- Subsequent status check (simulates re-login) -> should_show=false
  v_res := public.get_my_referral_prompt_status();
  IF (v_res ->> 'should_show')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T3e_FAIL: expected should_show=false after save, got %', v_res;
  END IF;

  -- Second save cannot overwrite
  v_res := public.submit_my_referral_source('save', 'facebook');
  IF (v_res ->> 'status') IS DISTINCT FROM 'already_answered' THEN
    RAISE EXCEPTION 'T3f_FAIL: expected already_answered, got %', v_res;
  END IF;
  RAISE NOTICE 'PASS [T3] save flow, allowlist enforcement, idempotency, re-login persistence';
END;
$$;

-- T4: User 3 dismiss -> permanent, cannot save afterwards
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', false);
DO $$
DECLARE v_res jsonb;
BEGIN
  v_res := public.submit_my_referral_source('dismiss', NULL);
  IF (v_res ->> 'status') IS DISTINCT FROM 'dismissed' THEN
    RAISE EXCEPTION 'T4a_FAIL: expected dismissed, got %', v_res;
  END IF;
  v_res := public.get_my_referral_prompt_status();
  IF (v_res ->> 'should_show')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T4b_FAIL: expected should_show=false after dismiss, got %', v_res;
  END IF;
  v_res := public.submit_my_referral_source('save', 'linkedin');
  IF (v_res ->> 'status') IS DISTINCT FROM 'already_dismissed' THEN
    RAISE EXCEPTION 'T4c_FAIL: expected already_dismissed, got %', v_res;
  END IF;
  v_res := public.submit_my_referral_source('dismiss', NULL);
  IF (v_res ->> 'status') IS DISTINCT FROM 'already_dismissed' THEN
    RAISE EXCEPTION 'T4d_FAIL: expected already_dismissed on repeat dismiss, got %', v_res;
  END IF;
  RAISE NOTICE 'PASS [T4] permanent dismissal prevents future prompt and writes';
END;
$$;

-- T5: User without profile row -> should_show=false, no_profile
SELECT set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', false);
DO $$
DECLARE v_res jsonb;
BEGIN
  v_res := public.get_my_referral_prompt_status();
  IF (v_res ->> 'should_show')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'T5a_FAIL: missing profile should not show prompt';
  END IF;
  v_res := public.submit_my_referral_source('save', 'other');
  IF (v_res ->> 'status') IS DISTINCT FROM 'no_profile' THEN
    RAISE EXCEPTION 'T5b_FAIL: expected no_profile, got %', v_res;
  END IF;
  RAISE NOTICE 'PASS [T5] missing profile handled safely';
END;
$$;

-- T6: Save all 7 allowed values + verify attribution_finalized_at, utm_source, and role untouched
RESET ROLE;
DO $$
DECLARE
  v_opts text[] := ARRAY['facebook','instagram','linkedin','google','recommendation','industry_event','other'];
  v_opt text;
  v_uid uuid;
  v_res jsonb;
  v_row public.profiles%ROWTYPE;
BEGIN
  -- Verify T2 user kept exact historical utm_source, attribution_finalized_at, and role
  SELECT * INTO v_row FROM public.profiles WHERE id = '10000000-0000-0000-0000-000000000002';
  IF v_row.referral_source <> 'google'
     OR v_row.utm_source IS DISTINCT FROM 'hist_utm_2'
     OR v_row.attribution_finalized_at IS DISTINCT FROM '2026-12-02T10:00:00Z'::timestamptz
     OR v_row.role <> 'user' THEN
    RAISE EXCEPTION 'T6a_FAIL: unexpected mutation on User 2: %', v_row;
  END IF;

  -- Verify User 1 unchanged
  SELECT * INTO v_row FROM public.profiles WHERE id = '10000000-0000-0000-0000-000000000001';
  IF v_row.referral_source <> 'linkedin' OR v_row.utm_source IS DISTINCT FROM 'hist_utm' THEN
    RAISE EXCEPTION 'T6b_FAIL: User 1 mutated: %', v_row;
  END IF;

  -- Test all 7 allowlisted values in rolled-back sub-users
  FOREACH v_opt IN ARRAY v_opts LOOP
    v_uid := gen_random_uuid();
    INSERT INTO public.profiles (id, role, full_name) VALUES (v_uid, 'user', 'Opt ' || v_opt);
    PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
    v_res := public.submit_my_referral_source('save', v_opt);
    IF (v_res ->> 'status') IS DISTINCT FROM 'saved' THEN
      RAISE EXCEPTION 'T6c_FAIL: option % failed: %', v_opt, v_res;
    END IF;
    SELECT * INTO v_row FROM public.profiles WHERE id = v_uid;
    IF v_row.referral_source IS DISTINCT FROM v_opt OR v_row.attribution_finalized_at IS NOT NULL THEN
      RAISE EXCEPTION 'T6c_FAIL: option % row mismatch: %', v_opt, v_row;
    END IF;
  END LOOP;
  RAISE NOTICE 'PASS [T6] all 7 values work; historical UTM, role, and attribution_finalized_at preserved';
END;
$$;
