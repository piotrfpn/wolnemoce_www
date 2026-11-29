SET LOCAL lock_timeout = '5s';
-- =============================================================================
-- WolneMoce — SPRINT 2A REV1 FINAL / P0-A: IMMEDIATE SECURITY CONTAINMENT
-- =============================================================================
-- Status: PREPARED FOR FINAL REVIEW — DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL
-- First target: wolnemoce-staging (ref: dakzrlicpmcinkvlmrgp)
-- Production eligibility: ONLY after 100% PASS on staging + separate owner approval
--
-- Scope (STRICTLY MINIMAL CONTAINMENT — zero changes to is_app_admin, triggers, or UTM):
--   1. Revoke EXECUTE on public.verify_review_collaboration(...) from PUBLIC, anon, authenticated;
--      retain existing EXECUTE for service_role (owner postgres retains EXECUTE).
--   2. Harden public.auth_profile_errors: ensure RLS enabled, revoke all excessive privileges
--      (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) from
--      PUBLIC, anon, authenticated; retain read-only SELECT for authenticated (guarded by
--      existing RLS policy auth_profile_errors_admin_select -> is_admin()).
--      Existing service_role grants are NOT expanded (left untouched by REVOKE FROM public/anon/authenticated).
--   3. Harden public.auth_profile_errors_id_seq: revoke USAGE, SELECT, UPDATE from
--      PUBLIC, anon, authenticated; existing service_role sequence grants remain untouched.
--
-- Operator Mandatory Pre-Execution Gate (OUTSIDE SQL, verified before running):
--   - Verify target Project REF (staging: dakzrlicpmcinkvlmrgp; prod: bbbtbnkfprwetvkypzlw).
--   - Verify supabase_migrations.schema_migrations matches expected state.
--   - Verify SHA-256 of this SQL file matches manifest.json before execution.
--   - Execute as a single atomic migration transaction (fail-fast).
-- =============================================================================

-- 1. Preflight structural & non-expansion guard (fail-fast inside transaction)
do $wm_p0a_guard$
begin
  if to_regclass('public.auth_profile_errors') is null
     or to_regclass('public.auth_profile_errors_id_seq') is null
     or to_regprocedure('public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)') is null
  then
    raise exception 'P0A_GUARD_FAIL: Expected WolneMoce objects (auth_profile_errors, sequence, verify_review_collaboration) not found.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'auth_profile_errors'
      and policyname = 'auth_profile_errors_admin_select'
      and cmd = 'SELECT'
  ) then
    raise exception 'P0A_GUARD_FAIL: Expected RLS policy auth_profile_errors_admin_select is missing.';
  end if;
end
$wm_p0a_guard$;

-- 2. Containment A: Restrict EXECUTE on verify_review_collaboration()
--    service_role already holds direct EXECUTE (verified live); explicit GRANT guarantees
--    it does not depend on PUBLIC inheritance without expanding privileges.
revoke execute on function public.verify_review_collaboration(
  uuid, public.wm_collaboration_verification_method, text, uuid, text, jsonb
) from public, anon, authenticated;

grant execute on function public.verify_review_collaboration(
  uuid, public.wm_collaboration_verification_method, text, uuid, text, jsonb
) to service_role;

-- 3. Containment B: Restrict table grants on public.auth_profile_errors
--    Note: Table-level REVOKE ALL from public, anon, authenticated also clears any
--    column-level grants for those roles while leaving service_role grants unchanged
--    (zero privilege expansion for service_role).
alter table public.auth_profile_errors enable row level security;

revoke all on table public.auth_profile_errors from public, anon, authenticated;

-- Retain minimal SELECT for authenticated so existing RLS policy
-- auth_profile_errors_admin_select (USING is_admin()) preserves admin read access.
grant select on table public.auth_profile_errors to authenticated;

-- 4. Containment C: Restrict sequence grants on public.auth_profile_errors_id_seq
--    Existing service_role sequence privileges remain untouched (zero privilege expansion).
revoke all on sequence public.auth_profile_errors_id_seq from public, anon, authenticated;

-- 5. Post-change atomic invariant assertions (effective privileges: table incl. MAINTAIN,
--    columns incl. REFERENCES, sequence, function; each positive service_role privilege
--    checked INDIVIDUALLY so PostgreSQL OR-semantics cannot mask a missing grant).
do $wm_p0a_assert$
declare
  v_col_violation boolean;
begin
  -- 5a. Function effective EXECUTE
  if has_function_privilege(
       'public',
       'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
       'EXECUTE'
     )
  then
    raise exception 'P0A_ASSERT_FAIL: Effective EXECUTE privileges on verify_review_collaboration() violated.';
  end if;

  -- 5b. Table effective privileges (all 8 PG17 privileges incl. MAINTAIN for negative checks;
  --     each required positive privilege for service_role checked individually!)
  if has_table_privilege('public', 'public.auth_profile_errors', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
     or has_table_privilege('anon', 'public.auth_profile_errors', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
     or has_table_privilege('authenticated', 'public.auth_profile_errors', 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
     or not has_table_privilege('authenticated', 'public.auth_profile_errors', 'SELECT')
     or not has_table_privilege('service_role', 'public.auth_profile_errors', 'SELECT')
     or not has_table_privilege('service_role', 'public.auth_profile_errors', 'INSERT')
     or not has_table_privilege('service_role', 'public.auth_profile_errors', 'UPDATE')
     or not has_table_privilege('service_role', 'public.auth_profile_errors', 'DELETE')
  then
    raise exception 'P0A_ASSERT_FAIL: Effective table privileges on auth_profile_errors violated.';
  end if;

  -- 5c. Column-level effective privileges (all 4 PG17 column privileges incl. REFERENCES;
  --     each positive privilege checked individually!)
  select exists (
    select 1
    from pg_catalog.pg_attribute a
    where a.attrelid = 'public.auth_profile_errors'::regclass
      and a.attnum > 0 and not a.attisdropped
      and (
        has_column_privilege('public', a.attrelid, a.attnum, 'SELECT, INSERT, UPDATE, REFERENCES')
        or has_column_privilege('anon', a.attrelid, a.attnum, 'SELECT, INSERT, UPDATE, REFERENCES')
        or has_column_privilege('authenticated', a.attrelid, a.attnum, 'INSERT, UPDATE, REFERENCES')
        or not has_column_privilege('authenticated', a.attrelid, a.attnum, 'SELECT')
        or not has_column_privilege('service_role', a.attrelid, a.attnum, 'SELECT')
        or not has_column_privilege('service_role', a.attrelid, a.attnum, 'INSERT')
        or not has_column_privilege('service_role', a.attrelid, a.attnum, 'UPDATE')
      )
  ) into v_col_violation;

  if v_col_violation then
    raise exception 'P0A_ASSERT_FAIL: Effective column privileges on auth_profile_errors violated.';
  end if;

  -- 5d. Sequence effective privileges (each positive service_role privilege checked individually!)
  if has_sequence_privilege('public', 'public.auth_profile_errors_id_seq', 'USAGE, SELECT, UPDATE')
     or has_sequence_privilege('anon', 'public.auth_profile_errors_id_seq', 'USAGE, SELECT, UPDATE')
     or has_sequence_privilege('authenticated', 'public.auth_profile_errors_id_seq', 'USAGE, SELECT, UPDATE')
     or not has_sequence_privilege('service_role', 'public.auth_profile_errors_id_seq', 'USAGE')
     or not has_sequence_privilege('service_role', 'public.auth_profile_errors_id_seq', 'SELECT')
     or not has_sequence_privilege('service_role', 'public.auth_profile_errors_id_seq', 'UPDATE')
  then
    raise exception 'P0A_ASSERT_FAIL: Effective sequence privileges on auth_profile_errors_id_seq violated.';
  end if;

  -- 5e. RLS remains enabled
  if not exists (
    select 1 from pg_catalog.pg_class
    where oid = 'public.auth_profile_errors'::regclass and relrowsecurity = true
  ) then
    raise exception 'P0A_ASSERT_FAIL: RLS is not enabled on public.auth_profile_errors.';
  end if;
end
$wm_p0a_assert$;
