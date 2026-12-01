-- Read-only preflight and postflight for the UTM and Google PKCE migrations.
-- Run as a database operator.
begin read only;

select c.relrowsecurity as profiles_rls_enabled
from pg_catalog.pg_class c
where c.oid = 'public.profiles'::regclass;

select policyname, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'public' and tablename = 'profiles'
order by policyname;

select conname, pg_get_constraintdef(oid) as constraint_definition
from pg_catalog.pg_constraint
where conrelid = 'public.profiles'::regclass
  and conname = 'profiles_referral_source_check';

select t.tgrelid::regclass as relation, t.tgname, t.tgenabled,
       pg_get_triggerdef(t.oid) as trigger_definition,
       pg_get_functiondef(t.tgfoid) as function_definition
from pg_catalog.pg_trigger t
where not t.tgisinternal
  and (t.tgrelid = 'public.profiles'::regclass
       or (t.tgrelid = 'auth.users'::regclass
           and (t.tgtype & 4) <> 0))
order by relation, t.tgname;

-- Each of the 7 private columns should show {service_role} for SELECT and {} for
-- INSERT and UPDATE across anon/authenticated.
select a.attname as column_name,
       array(select r from unnest(array['anon', 'authenticated', 'service_role']) r
             where has_column_privilege(r, a.attrelid, a.attnum, 'SELECT')) as select_roles,
       array(select r from unnest(array['anon', 'authenticated']) r
             where has_column_privilege(r, a.attrelid, a.attnum, 'INSERT')) as api_insert_roles,
       array(select r from unnest(array['anon', 'authenticated']) r
             where has_column_privilege(r, a.attrelid, a.attnum, 'UPDATE')) as api_update_roles
from pg_catalog.pg_attribute a
where a.attrelid = 'public.profiles'::regclass
  and not a.attisdropped
  and a.attname in ('utm_source', 'utm_medium', 'utm_campaign', 'utm_content',
                    'utm_captured_at', 'referral_source', 'attribution_finalized_at',
                    'created_at', 'id', 'role', 'full_name')
order by a.attname;

select r as api_role,
       has_table_privilege(r, 'public.profiles', 'DELETE') as can_delete_profile,
       has_table_privilege(r, 'public.profiles', 'TRUNCATE') as can_truncate_profiles
from unnest(array['anon', 'authenticated']) r;

select p.oid::regprocedure as function_name, p.proowner::regrole as owner,
       p.prosecdef as security_definer, p.proconfig, p.proacl,
       array(select r from unnest(array['public', 'anon', 'authenticated', 'service_role']) r
             where has_function_privilege(r, p.oid, 'EXECUTE')) as execute_roles
from pg_catalog.pg_proc p
where p.oid in (
  to_regprocedure('public.handle_new_user()'),
  to_regprocedure('public.save_own_profile_utm(text,text,text,text)'),
  to_regprocedure('public.capture_google_profile_attribution(uuid,text,text,text,text,text)'),
  to_regprocedure('public.finalize_google_signup_attribution(uuid,text,text,text,text,text,text)'),
  to_regprocedure('private.remember_google_signup_flow()')
)
order by p.proname;

-- Preflight: all seven required columns present. Postflight: legacy_is_noop and
-- has_deferred_trigger true, private_schema_api_roles and proof_table_api_roles empty.
with flow_columns(column_name) as (
  values ('user_id'), ('authentication_method'), ('provider_type'), ('referrer'),
         ('code_challenge'), ('auth_code'), ('auth_code_issued_at')
)
select array(
         select f.column_name from flow_columns f where not exists (
           select 1 from pg_catalog.pg_attribute a
           where a.attrelid = to_regclass('auth.flow_state')
             and a.attname = f.column_name and a.attnum > 0 and not a.attisdropped
         )
       ) as missing_pkce_columns,
       exists (
         select 1 from pg_catalog.pg_proc p
         where p.oid = to_regprocedure('public.capture_google_profile_attribution(uuid,text,text,text,text,text)')
           and not p.prosecdef and btrim(p.prosrc, E' \n\r\t') = 'select false;'
       ) as legacy_is_noop,
       exists (
         select 1 from pg_catalog.pg_trigger t
         where t.tgrelid = to_regclass('auth.users') and t.tgname = 'remember_google_signup_flow'
           and t.tgenabled in ('O', 'A') and t.tgdeferrable and t.tginitdeferred
           and t.tgfoid = to_regprocedure('private.remember_google_signup_flow()')
       ) as has_deferred_trigger;

select c.relrowsecurity as proof_table_rls_enabled,
       array(select r from unnest(array['public', 'anon', 'authenticated', 'service_role']) r
             where has_schema_privilege(r, c.relnamespace, 'USAGE')) as private_schema_api_roles,
       array(select r from unnest(array['public', 'anon', 'authenticated', 'service_role']) r
             where has_table_privilege(r, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
         as proof_table_api_roles
from pg_catalog.pg_class c
where c.oid = to_regclass('private.google_signup_flow');

select count(*) as auth_users_without_profile
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

rollback;
