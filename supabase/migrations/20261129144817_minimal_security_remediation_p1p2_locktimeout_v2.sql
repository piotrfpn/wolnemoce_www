SET LOCAL lock_timeout = '5s';
-- =============================================================================
-- WolneMoce — SPRINT 2C: P1/P2 MINIMAL SECURITY REMEDIATION (v2, F1, F2, F3, F5, F6)
-- =============================================================================
-- Status: PREPARED FOR REVIEW — DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL
-- Change vs v1:
--   - F1 prevent_company_self_verification() uses hardened public.is_app_admin()
--     (from P0-B) instead of `session_user = 'postgres'`, preventing bypass under
--     role impersonation (SET LOCAL ROLE authenticated) and unifying with P0-B.
-- Prerequisite:
--   1. P0-A and P0-B applied and verified.
--   2. MANDATORY FOR ZERO-DOWNTIME (F2): Deploy the minimal 4-file F2 app patch
--      BEFORE applying this SQL migration to production!
-- =============================================================================

-- 1. Preflight guard
do $wm_p1p2_guard$
begin
  if to_regclass('public.companies') is null
     or to_regclass('public.company_certificates') is null
     or to_regclass('public.auth_profile_errors') is null
     or to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.is_app_admin()') is null
     or to_regprocedure('public.is_trusted_system_context()') is null
     or to_regprocedure('public.prevent_company_self_verification()') is null
     or to_regprocedure('public.admin_change_company_offer_limit(uuid,integer,text)') is null
  then
    raise exception 'P1P2_GUARD_FAIL: Missing expected schema tables or functions.';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.companies'::regclass
      and attname = 'custom_active_pending_offer_limit'
      and not attisdropped
  ) then
    raise exception 'P1P2_GUARD_FAIL: Missing public.companies.custom_active_pending_offer_limit.';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.company_certificates'::regclass
      and attname in ('admin_note', 'verified_by')
      and not attisdropped
    having pg_catalog.count(*) = 2
  ) then
    raise exception 'P1P2_GUARD_FAIL: Missing expected moderation columns on public.company_certificates.';
  end if;

  if has_function_privilege(
       'anon',
       'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
       'EXECUTE'
     )
     or has_function_privilege('anon', 'public.is_app_admin()', 'EXECUTE')
     or has_table_privilege('anon', 'public.auth_profile_errors', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
  then
    raise exception 'P1P2_GUARD_FAIL: P0-A or P0-B containment invariant violated before P1/P2.';
  end if;
end
$wm_p1p2_guard$;

-- 2. F1 — Harden public.prevent_company_self_verification() (uses P0-B is_app_admin())
create or replace function public.prevent_company_self_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  -- Unified P0-B authorization check: true ONLY for verified portal admins (profiles.role='admin'),
  -- service_role, or direct SQL Editor/migrations outside PostgREST/impersonated client roles.
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_verified := false;

    if new.plan is distinct from 'free' then
      new.plan := 'free';
    end if;

    new.custom_active_pending_offer_limit := null;
    new.verification_method := 'manual';

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.is_verified = false and new.is_verified = true then
      raise exception 'Only administrators can verify a company.';
    end if;

    if old.plan is distinct from new.plan then
      raise exception 'COMPANY_PLAN_CHANGE_FORBIDDEN: Only admin can change company plan.';
    end if;

    if old.custom_active_pending_offer_limit is distinct from new.custom_active_pending_offer_limit then
      raise exception 'COMPANY_OFFER_LIMIT_CHANGE_FORBIDDEN: Only admin can change company offer limit.';
    end if;

    if old.verification_method is distinct from new.verification_method then
      new.verification_method := old.verification_method;
    end if;

    if old.is_verified = true then
      if old.name is distinct from new.name
         or old.slug is distinct from new.slug
         or old.nip is distinct from new.nip
         or old.description is distinct from new.description
         or old.industry is distinct from new.industry
         or old.industries is distinct from new.industries
         or old.service_types is distinct from new.service_types
         or old.location_voivodeship is distinct from new.location_voivodeship
         or old.location_city is distinct from new.location_city
         or old.website_url is distinct from new.website_url
         or old.country_code is distinct from new.country_code
         or old.tax_id is distinct from new.tax_id
         or old.registration_number is distinct from new.registration_number
         or old.registered_address is distinct from new.registered_address
         or old.verification_method is distinct from new.verification_method
      then
        new.is_verified := false;
      end if;
    end if;

    return new;
  end if;

  return new;
end;
$function$;

-- 3. F2 — Column-level SELECT hardening on public.company_certificates
revoke select on public.company_certificates from public, anon, authenticated;

grant select (
  id,
  company_id,
  name,
  issuer,
  certificate_number,
  issued_at,
  expires_at,
  visibility,
  verification_status,
  file_bucket,
  file_path,
  file_name,
  mime_type,
  size_bytes,
  verified_at,
  created_at,
  updated_at
) on public.company_certificates to anon, authenticated;

comment on table public.company_certificates is
  'Company certificates. Do not use select(*) from client/non-admin code; admin_note and verified_by are restricted by column-level SELECT grants to service_role/admin workflows.';

-- 4. F3 — Revoke direct EXECUTE on 3 unused legacy wm_* SECURITY DEFINER RPCs
revoke execute on function public.get_current_plan_for_firma(uuid) from public, anon, authenticated;
grant execute on function public.get_current_plan_for_firma(uuid) to service_role;

revoke execute on function public.increment_offer_views(uuid) from public, anon, authenticated;
grant execute on function public.increment_offer_views(uuid) to service_role;

revoke execute on function public.increment_offer_inquiries(uuid) from public, anon, authenticated;
grant execute on function public.increment_offer_inquiries(uuid) to service_role;

-- 5. F5 — Explicit qualification + immutable search_path = '' on all 10 functions
alter function public.prevent_company_certificates_visibility_change() set search_path = '';
alter function public.protect_company_certificates_admin_fields() set search_path = '';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$function$;

create or replace function public.storage_certificate_company_id_from_path(object_name text)
returns uuid
language plpgsql
stable
set search_path = ''
as $function$
declare
  path_parts text[];
begin
  path_parts := pg_catalog.string_to_array(object_name, '/');

  if pg_catalog.array_length(path_parts, 1) < 5 then
    return null;
  end if;

  if path_parts[1] <> 'companies' then
    return null;
  end if;

  if path_parts[3] <> 'certificates' then
    return null;
  end if;

  return path_parts[2]::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$function$;

create or replace function public.storage_company_id_from_path(object_name text)
returns uuid
language plpgsql
stable
set search_path = ''
as $function$
declare
  path_parts text[];
  parsed_company_id uuid;
begin
  path_parts := pg_catalog.string_to_array(object_name, '/');

  if pg_catalog.array_length(path_parts, 1) < 4 then
    return null;
  end if;

  if path_parts[1] <> 'companies' or path_parts[3] <> 'presentation' then
    return null;
  end if;

  begin
    parsed_company_id := path_parts[2]::uuid;
  exception
    when others then
      return null;
  end;

  return parsed_company_id;
end;
$function$;

create or replace function public.storage_offer_image_offer_id_from_path(object_name text)
returns uuid
language plpgsql
stable
set search_path = ''
as $function$
declare
  path_parts text[];
  parsed_offer_id uuid;
begin
  path_parts := pg_catalog.string_to_array(object_name, '/');

  if pg_catalog.array_length(path_parts, 1) < 3 then
    return null;
  end if;

  begin
    parsed_offer_id := path_parts[2]::uuid;
  exception
    when others then
      return null;
  end;

  return parsed_offer_id;
end;
$function$;

create or replace function public.storage_offer_image_user_id_from_path(object_name text)
returns uuid
language plpgsql
stable
set search_path = ''
as $function$
declare
  path_parts text[];
  parsed_user_id uuid;
begin
  path_parts := pg_catalog.string_to_array(object_name, '/');

  if pg_catalog.array_length(path_parts, 1) < 3 then
    return null;
  end if;

  begin
    parsed_user_id := path_parts[1]::uuid;
  exception
    when others then
      return null;
  end;

  return parsed_user_id;
end;
$function$;

create or replace function public.update_firmy_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.search_vector := pg_catalog.to_tsvector(
    'pg_catalog.simple'::regconfig,
    coalesce(new.nazwa, '') || ' ' ||
    coalesce(new.description, '') || ' ' ||
    coalesce(new.city, '') || ' ' ||
    coalesce(new.nip, '') || ' ' ||
    coalesce(new.regon, '') || ' ' ||
    coalesce(new.krs, '')
  );
  return new;
end;
$function$;

create or replace function public.update_oferty_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.search_vector := pg_catalog.to_tsvector(
    'pg_catalog.simple'::regconfig,
    coalesce(new.title, '') || ' ' ||
    coalesce(new.description, '') || ' ' ||
    coalesce(new.city, '') || ' ' ||
    coalesce(pg_catalog.array_to_string(new.equipment, ' '), '') || ' ' ||
    coalesce(pg_catalog.array_to_string(new.custom_certifications, ' '), '')
  );
  return new;
end;
$function$;

alter function public.validate_company_certificates_consistency() set search_path = '';

-- 6. F6 — Revoke unnecessary direct EXECUTE on 15 SECURITY DEFINER triggers
revoke execute on function public.enforce_free_plan_offer_limits() from public, anon, authenticated;
revoke execute on function public.enforce_plan_offer_limits() from public, anon, authenticated;
revoke execute on function public.handle_firma_opinie_rating_recalc() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_offer_promotion_change() from public, anon, authenticated;
revoke execute on function public.prevent_company_self_verification() from public, anon, authenticated;
revoke execute on function public.prevent_offer_images_self_publish() from public, anon, authenticated;
revoke execute on function public.prevent_offer_status_self_publish() from public, anon, authenticated;
revoke execute on function public.prevent_profile_role_escalation() from public, anon, authenticated;
revoke execute on function public.protect_firma_opinie_admin_fields() from public, anon, authenticated;
revoke execute on function public.protect_firma_verification_requests_fields() from public, anon, authenticated;
revoke execute on function public.protect_firmy_admin_fields() from public, anon, authenticated;
revoke execute on function public.protect_inquiry_fields() from public, anon, authenticated;
revoke execute on function public.protect_oferty_admin_fields() from public, anon, authenticated;
revoke execute on function public.protect_profiles_role() from public, anon, authenticated;

-- 7. Post-change atomic invariant assertions (fail-fast)
do $wm_p1p2_assert$
declare
  v_mutable_count integer;
begin
  if pg_catalog.pg_get_functiondef('public.prevent_company_self_verification()'::regprocedure)
     not ilike '%COMPANY_OFFER_LIMIT_CHANGE_FORBIDDEN%'
     or pg_catalog.pg_get_functiondef('public.prevent_company_self_verification()'::regprocedure)
     not ilike '%public.is_app_admin()%'
  then
    raise exception 'P1P2_ASSERT_FAIL: F1 guard or is_app_admin() check missing.';
  end if;

  if has_column_privilege('public', 'public.company_certificates', 'admin_note', 'SELECT')
     or has_column_privilege('anon', 'public.company_certificates', 'admin_note', 'SELECT')
     or has_column_privilege('authenticated', 'public.company_certificates', 'admin_note', 'SELECT')
     or has_column_privilege('public', 'public.company_certificates', 'verified_by', 'SELECT')
     or has_column_privilege('anon', 'public.company_certificates', 'verified_by', 'SELECT')
     or has_column_privilege('authenticated', 'public.company_certificates', 'verified_by', 'SELECT')
     or not has_column_privilege('anon', 'public.company_certificates', 'name', 'SELECT')
     or not has_column_privilege('authenticated', 'public.company_certificates', 'name', 'SELECT')
     or not has_column_privilege('service_role', 'public.company_certificates', 'admin_note', 'SELECT')
     or not has_column_privilege('service_role', 'public.company_certificates', 'verified_by', 'SELECT')
  then
    raise exception 'P1P2_ASSERT_FAIL: F2 column-level SELECT grants on public.company_certificates violated.';
  end if;

  if has_function_privilege('public', 'public.get_current_plan_for_firma(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.get_current_plan_for_firma(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.get_current_plan_for_firma(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.get_current_plan_for_firma(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.increment_offer_views(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.increment_offer_views(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.increment_offer_views(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.increment_offer_inquiries(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.increment_offer_inquiries(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.increment_offer_inquiries(uuid)', 'EXECUTE')
  then
    raise exception 'P1P2_ASSERT_FAIL: F3 EXECUTE privileges on legacy wm_* RPCs violated.';
  end if;

  select pg_catalog.count(*)::integer into v_mutable_count
  from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
    and not exists (
      select 1 from pg_catalog.pg_depend d
      where d.objid = p.oid and d.deptype = 'e'
    )
    and (p.proconfig is null or not exists (
      select 1 from unnest(p.proconfig) cfg where cfg like 'search_path=%'
    ));

  if v_mutable_count <> 0 then
    raise exception 'P1P2_ASSERT_FAIL: F5 expected 0 mutable search_path app functions, found %.', v_mutable_count;
  end if;

  if exists (
    select 1
    from unnest(array[
      'public.enforce_free_plan_offer_limits()',
      'public.enforce_plan_offer_limits()',
      'public.handle_firma_opinie_rating_recalc()',
      'public.handle_new_user()',
      'public.handle_offer_promotion_change()',
      'public.prevent_company_self_verification()',
      'public.prevent_offer_images_self_publish()',
      'public.prevent_offer_status_self_publish()',
      'public.prevent_profile_role_escalation()',
      'public.protect_firma_opinie_admin_fields()',
      'public.protect_firma_verification_requests_fields()',
      'public.protect_firmy_admin_fields()',
      'public.protect_inquiry_fields()',
      'public.protect_oferty_admin_fields()',
      'public.protect_profiles_role()'
    ]) as fn_sig
    cross join unnest(array['public', 'anon', 'authenticated']) as r
    where has_function_privilege(r, fn_sig, 'EXECUTE')
  ) then
    raise exception 'P1P2_ASSERT_FAIL: F6 trigger function still executable by client role.';
  end if;

  if not has_function_privilege('authenticated', 'public.admin_change_company_offer_limit(uuid,integer,text)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.admin_change_company_plan(uuid,text,text)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.get_my_capacity_requests(uuid)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.is_admin()', 'EXECUTE')
     or not has_function_privilege('anon', 'public.user_owns_company(uuid)', 'EXECUTE')
  then
    raise exception 'P1P2_ASSERT_FAIL: Required app RPC or RLS helper EXECUTE privilege unexpectedly missing.';
  end if;

  if has_function_privilege('anon', 'public.is_app_admin()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.is_app_admin()', 'EXECUTE')
     or has_function_privilege(
          'authenticated',
          'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
          'EXECUTE'
        )
     or has_table_privilege('anon', 'public.auth_profile_errors', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
     or has_table_privilege('authenticated', 'public.profiles', 'TRUNCATE')
  then
    raise exception 'P1P2_ASSERT_FAIL: P0-A or P0-B security invariant regressed.';
  end if;
end
$wm_p1p2_assert$;
