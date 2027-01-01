-- SEC.2.1C.1a.1 — FULL PREFLIGHT (READ-ONLY)
-- Captures full function definitions, owners, SECURITY DEFINER, proconfig,
-- explicit ACL entries (including PUBLIC pseudo-role grantee = 0 via aclexplode),
-- effective role EXECUTE privileges, triggers, and aggregate profile counts.

SELECT
  current_database() AS db_name,
  current_user AS db_user,
  pg_catalog.now() AS checked_at;

SELECT
  n.nspname AS schema_name,
  p.proname AS func_name,
  pg_get_function_identity_arguments(p.oid) AS args,
  p.prosecdef AS security_definer,
  p.proconfig AS config,
  pg_get_userbyid(p.proowner) AS owner,
  p.proacl::text AS proacl,
  EXISTS (
    SELECT 1
    FROM pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS a
    WHERE a.grantee = 0::oid AND a.privilege_type = 'EXECUTE'
  ) AS acl_public_execute,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec_effective,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec_effective,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec_effective,
  pg_get_functiondef(p.oid) AS definition
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'handle_new_user',
    'finalize_google_signup_attribution',
    'capture_google_profile_attribution'
  )
ORDER BY p.proname;

-- Detailed ACL breakdown (grantee = PUBLIC when oid = 0)
SELECT
  p.proname AS func_name,
  CASE WHEN a.grantee = 0::oid THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
  pg_get_userbyid(a.grantor) AS grantor,
  a.privilege_type,
  a.is_grantable
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS a
WHERE n.nspname = 'public'
  AND p.proname IN (
    'handle_new_user',
    'finalize_google_signup_attribution',
    'capture_google_profile_attribution'
  )
ORDER BY p.proname, grantee, a.privilege_type;

-- Triggers on auth.users and public.profiles
SELECT
  t.tgname AS trigger_name,
  n.nspname || '.' || c.relname AS target_table,
  t.tgenabled AS enabled_state,
  pg_get_triggerdef(t.oid) AS trigger_def
FROM pg_catalog.pg_trigger t
JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE NOT t.tgisinternal
  AND (
    (n.nspname = 'auth' AND c.relname = 'users')
    OR (n.nspname = 'public' AND c.relname = 'profiles')
  )
ORDER BY target_table, trigger_name;

-- Aggregate counters (no PII)
SELECT
  count(*) AS total_profiles,
  count(*) FILTER (
    WHERE utm_source IS NOT NULL
       OR utm_medium IS NOT NULL
       OR utm_campaign IS NOT NULL
       OR utm_content IS NOT NULL
       OR utm_captured_at IS NOT NULL
  ) AS profiles_with_utm,
  count(*) FILTER (WHERE referral_source IS NOT NULL) AS profiles_with_referral
FROM public.profiles;
