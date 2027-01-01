-- SEC.2.1C.1a.1 — FUNCTIONAL POSTFLIGHT ASSERTIONS
DO $$
DECLARE
  v_handle_oid oid := 'public.handle_new_user()'::regprocedure;
  v_finalize_oid oid := 'public.finalize_google_signup_attribution(uuid,text,text,text,text,text,text)'::regprocedure;
  v_capture_oid oid := 'public.capture_google_profile_attribution(uuid,text,text,text,text,text)'::regprocedure;
  v_handle_def text;
  v_finalize_def text;
  v_capture_def text;
  v_owner text;
  v_secdef boolean;
  v_cfg text[];
BEGIN
  -- 1. Check PUBLIC strictly via ACL (grantee = 0) + effective privileges of roles
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS a
    WHERE p.oid IN (v_handle_oid, v_finalize_oid, v_capture_oid)
      AND a.grantee = 0::oid
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: PUBLIC holds EXECUTE ACL on one or more attribution functions';
  END IF;

  IF has_function_privilege('anon', v_handle_oid, 'EXECUTE')
     OR has_function_privilege('authenticated', v_handle_oid, 'EXECUTE')
     OR has_function_privilege('service_role', v_handle_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: handle_new_user EXECUTE privileges violated';
  END IF;

  IF has_function_privilege('anon', v_finalize_oid, 'EXECUTE')
     OR has_function_privilege('authenticated', v_finalize_oid, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_finalize_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: finalize_google_signup_attribution EXECUTE privileges violated';
  END IF;

  IF has_function_privilege('anon', v_capture_oid, 'EXECUTE')
     OR has_function_privilege('authenticated', v_capture_oid, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_capture_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: capture_google_profile_attribution EXECUTE privileges violated';
  END IF;

  -- 2. Verify owners, SECURITY DEFINER, search_path, and lock_timeout
  SELECT pg_get_userbyid(proowner), prosecdef, proconfig
  INTO v_owner, v_secdef, v_cfg
  FROM pg_catalog.pg_proc WHERE oid = v_handle_oid;
  IF v_owner <> 'postgres' OR NOT v_secdef OR NOT ('search_path=""' = ANY(coalesce(v_cfg, '{}'))) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: handle_new_user metadata violated (owner=%, secdef=%, cfg=%)', v_owner, v_secdef, v_cfg;
  END IF;

  SELECT pg_get_userbyid(proowner), prosecdef, proconfig
  INTO v_owner, v_secdef, v_cfg
  FROM pg_catalog.pg_proc WHERE oid = v_finalize_oid;
  IF v_owner <> 'postgres' OR NOT v_secdef
     OR NOT ('search_path=""' = ANY(coalesce(v_cfg, '{}')))
     OR NOT ('lock_timeout=100ms' = ANY(coalesce(v_cfg, '{}'))) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: finalize_google_signup_attribution metadata violated (owner=%, secdef=%, cfg=%)', v_owner, v_secdef, v_cfg;
  END IF;

  -- 3. Trigger integrity
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'auth'
      AND c.relname = 'users'
      AND t.tgname = 'on_auth_user_created'
      AND t.tgenabled = 'O'
      AND t.tgfoid = v_handle_oid
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: on_auth_user_created trigger missing or disabled';
  END IF;

  -- 4. Definition assertions (Safe Mode enforced, referral_source normalization intact)
  v_handle_def := pg_get_functiondef(v_handle_oid);
  IF v_handle_def ~* '''utm_source''|''utm_medium''|''utm_campaign''|''utm_content''' THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: handle_new_user still extracts utm_* keys';
  END IF;
  IF v_handle_def NOT LIKE '%referral_source%'
     OR v_handle_def NOT LIKE '%left(%120%'
     OR v_handle_def NOT LIKE '%nullif(%' THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: handle_new_user lost expected referral_source normalization';
  END IF;

  v_finalize_def := pg_get_functiondef(v_finalize_oid);
  IF v_finalize_def ~* 'set\s+utm_source\s*=\s*v_source|utm_captured_at\s*=\s*case' THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: finalize_google_signup_attribution still persists p_utm_* values';
  END IF;

  v_capture_def := pg_get_functiondef(v_capture_oid);
  IF v_capture_def NOT ILIKE '%select false;%' THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAIL: capture_google_profile_attribution is no longer a no-op stub';
  END IF;

  RAISE NOTICE 'POSTFLIGHT_PASS: SEC.2.1C.1a.1 all assertions succeeded';
END;
$$;
