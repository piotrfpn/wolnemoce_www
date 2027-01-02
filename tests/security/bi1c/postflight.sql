-- BI.1C — FUNCTIONAL POSTFLIGHT ASSERTIONS
DO $$
DECLARE
  v_get_oid oid := 'public.get_my_referral_prompt_status()'::regprocedure;
  v_sub_oid oid := 'public.submit_my_referral_source(text,text)'::regprocedure;
  v_owner text;
  v_secdef boolean;
  v_cfg text[];
BEGIN
  -- 1. Column exists and has zero direct grants for anon/authenticated
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles'
      AND column_name = 'referral_prompt_dismissed_at'
  ) THEN
    RAISE EXCEPTION 'BI1C_POSTFLIGHT_FAIL: referral_prompt_dismissed_at column missing';
  END IF;

  IF has_column_privilege('anon', 'public.profiles', 'referral_prompt_dismissed_at', 'SELECT')
     OR has_column_privilege('anon', 'public.profiles', 'referral_prompt_dismissed_at', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.profiles', 'referral_prompt_dismissed_at', 'SELECT')
     OR has_column_privilege('authenticated', 'public.profiles', 'referral_prompt_dismissed_at', 'UPDATE')
     OR has_column_privilege('anon', 'public.profiles', 'referral_source', 'SELECT')
     OR has_column_privilege('anon', 'public.profiles', 'referral_source', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.profiles', 'referral_source', 'SELECT')
     OR has_column_privilege('authenticated', 'public.profiles', 'referral_source', 'UPDATE') THEN
    RAISE EXCEPTION 'BI1C_POSTFLIGHT_FAIL: direct column privileges leaked on referral columns';
  END IF;

  -- 2. PUBLIC ACL strictly absent (grantee = 0), anon denied, authenticated granted
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS a
    WHERE p.oid IN (v_get_oid, v_sub_oid)
      AND a.grantee = 0::oid AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'BI1C_POSTFLIGHT_FAIL: PUBLIC holds EXECUTE ACL on BI.1C RPC';
  END IF;

  IF has_function_privilege('anon', v_get_oid, 'EXECUTE')
     OR has_function_privilege('anon', v_sub_oid, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_get_oid, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_sub_oid, 'EXECUTE')
     OR has_function_privilege('service_role', v_get_oid, 'EXECUTE')
     OR has_function_privilege('service_role', v_sub_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'BI1C_POSTFLIGHT_FAIL: role EXECUTE privileges mismatch';
  END IF;

  -- 3. SECURITY DEFINER, owner=postgres, hardened search_path, lock_timeout
  FOR v_owner, v_secdef, v_cfg IN
    SELECT pg_get_userbyid(proowner), prosecdef, proconfig
    FROM pg_catalog.pg_proc
    WHERE oid IN (v_get_oid, v_sub_oid)
  LOOP
    IF v_owner <> 'postgres' OR NOT v_secdef
       OR NOT ('search_path=""' = ANY(coalesce(v_cfg, '{}')))
       OR NOT ('lock_timeout=100ms' = ANY(coalesce(v_cfg, '{}'))) THEN
      RAISE EXCEPTION 'BI1C_POSTFLIGHT_FAIL: metadata mismatch (owner=%, secdef=%, cfg=%)', v_owner, v_secdef, v_cfg;
    END IF;
  END LOOP;

  RAISE NOTICE 'BI1C_POSTFLIGHT_PASS: all assertions succeeded';
END;
$$;
