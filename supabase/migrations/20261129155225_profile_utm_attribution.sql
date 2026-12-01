SET LOCAL lock_timeout = '5s';
-- =============================================================================
-- WolneMoce — SPRINT 4: PROFILE UTM ATTRIBUTION & REFERRAL SOURCE
-- =============================================================================
-- Keeps acquisition data private while retaining legacy profile access and all
-- P0-A, P0-B, and P1/P2 security invariants.
-- Includes:
--   - 6 attribution columns + durable protected attribution_finalized_at marker
--   - 7-value referral_source allowlist in SQL functions and CHECK constraint
--   - Atomic first-attribution finalization (even when UTM and referral are empty)
--   - 15-minute Google signup window as an additional guard (not sole proof)
-- Apply using the Supabase migration runner's transaction (staging first).
-- =============================================================================

-- 1. Preflight guard (fail-fast if required objects or P0/P1/P2 invariants are missing)
do $wm_utm_guard$
begin
  if to_regclass('public.profiles') is null
     or to_regclass('public.company_certificates') is null
     or to_regclass('public.auth_profile_errors') is null
     or to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.is_app_admin()') is null
     or to_regprocedure('public.protect_profiles_role()') is null
  then
    raise exception 'UTM_GUARD_FAIL: Missing required schema tables or security functions.';
  end if;

  if has_function_privilege('anon', 'public.is_app_admin()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.is_app_admin()', 'EXECUTE')
     or has_function_privilege(
          'authenticated',
          'public.verify_review_collaboration(uuid,public.wm_collaboration_verification_method,text,uuid,text,jsonb)',
          'EXECUTE'
        )
     or has_table_privilege('anon', 'public.auth_profile_errors', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
     or has_column_privilege('anon', 'public.company_certificates', 'admin_note', 'SELECT')
     or has_column_privilege('authenticated', 'public.company_certificates', 'admin_note', 'SELECT')
  then
    raise exception 'UTM_GUARD_FAIL: P0-A, P0-B, or P1/P2 security invariant violated before UTM migration.';
  end if;
end
$wm_utm_guard$;

-- 2. Add private attribution columns, CHECK constraint, and partial indexes
--    (zero backfill of existing accounts: legacy rows keep NULL values)
alter table public.profiles
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_captured_at timestamptz,
  add column if not exists referral_source text,
  add column if not exists attribution_finalized_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_referral_source_check,
  add constraint profiles_referral_source_check
    check (
      referral_source is null
      or referral_source in (
        'facebook',
        'instagram',
        'linkedin',
        'google',
        'recommendation',
        'industry_event',
        'other'
      )
    );

create index if not exists idx_profiles_utm_source_created
  on public.profiles (utm_source, created_at desc)
  where utm_source is not null;

create index if not exists idx_profiles_utm_campaign_created
  on public.profiles (utm_campaign, created_at desc)
  where utm_campaign is not null;

-- 3. Column-level privilege hardening on public.profiles
do $wm_utm_grants$
declare
  v_private_columns constant text[] := array[
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_captured_at',
    'referral_source',
    'attribution_finalized_at'
  ];
  v_role text;
  v_privilege text;
  v_columns text;
begin
  -- A table-level REVOKE also clears column grants for that privilege.
  -- Record the effective legacy access, revoke, then restore it by column.
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_privilege in array array['SELECT', 'INSERT', 'UPDATE'] loop
      select pg_catalog.string_agg(pg_catalog.quote_ident(attname), ', ' order by attnum)
      into v_columns
      from pg_catalog.pg_attribute
      where attrelid = 'public.profiles'::regclass
        and attnum > 0
        and not attisdropped
        and attname <> all (v_private_columns)
        and (v_privilege = 'SELECT' or attname <> 'created_at')
        and (v_privilege <> 'INSERT' or attname <> 'role')
        and (v_privilege <> 'UPDATE' or attname <> 'id')
        and has_column_privilege(v_role, attrelid, attnum, v_privilege);

      execute pg_catalog.format('revoke %s on public.profiles from %I', v_privilege, v_role);
      if v_columns is not null then
        execute pg_catalog.format('grant %s (%s) on public.profiles to %I', v_privilege, v_columns, v_role);
      end if;
    end loop;
  end loop;

  -- Profile deletion continues through Auth's foreign key cascade.
  revoke select, insert, update on public.profiles from public;
  revoke delete, truncate on public.profiles from public, anon, authenticated;
  revoke select (utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at, referral_source, attribution_finalized_at),
         insert (utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at, referral_source, attribution_finalized_at, created_at, role),
         update (utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at, referral_source, attribution_finalized_at, created_at, id)
    on public.profiles from public, anon, authenticated;
end;
$wm_utm_grants$;

grant select (utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at, referral_source, attribution_finalized_at)
  on public.profiles to service_role;

comment on table public.profiles is
  'User profiles. Do not use select(*) from client/non-admin code; utm_*, referral_source, and attribution_finalized_at are restricted by column-level SELECT grants to service_role admin reporting.';

-- 4. Update handle_new_user() trigger for email signup attribution (preserves F5/F6)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', '');
  v_attribution jsonb;
  v_raw_referral text;
  v_referral text;
  v_now timestamptz := pg_catalog.now();
begin
  -- Email signup supplies attribution as string metadata. Google uses the OAuth callback.
  if v_provider = 'email'
    and pg_catalog.jsonb_typeof(new.raw_user_meta_data) = 'object'
  then
    select pg_catalog.jsonb_object_agg(
      key,
      nullif(
        pg_catalog.left(
          pg_catalog.btrim(pg_catalog.regexp_replace(value #>> '{}', '[[:space:]<>]+', ' ', 'g')),
          120
        ),
        ''
      )
    )
    into v_attribution
    from pg_catalog.jsonb_each(new.raw_user_meta_data)
    where key in ('utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'referral_source')
      and pg_catalog.jsonb_typeof(value) = 'string';

    v_raw_referral := pg_catalog.lower(pg_catalog.btrim(coalesce(v_attribution ->> 'referral_source', '')));
    if v_raw_referral in (
      'facebook', 'instagram', 'linkedin', 'google', 'recommendation', 'industry_event', 'other'
    ) then
      v_referral := v_raw_referral;
    else
      v_referral := null;
    end if;
  end if;

  insert into public.profiles (
    id,
    role,
    full_name,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    utm_captured_at,
    referral_source,
    attribution_finalized_at
  )
  values (
    new.id,
    'user'::public.user_role,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      pg_catalog.split_part(new.email, '@', 1),
      ''
    ),
    v_attribution ->> 'utm_source',
    v_attribution ->> 'utm_medium',
    v_attribution ->> 'utm_campaign',
    v_attribution ->> 'utm_content',
    case when coalesce(
           v_attribution ->> 'utm_source',
           v_attribution ->> 'utm_medium',
           v_attribution ->> 'utm_campaign',
           v_attribution ->> 'utm_content'
         ) is not null
      then v_now
    end,
    v_referral,
    case when v_provider = 'google' then null else v_now end
  )
  on conflict (id) do nothing;

  -- Catch a skipped INSERT as well as allowing actual SQL errors to reach Auth.
  if not found and not exists (select 1 from public.profiles where id = new.id) then
    raise exception 'Profile was not created for the new Auth user';
  end if;
  return new;
end;
$function$;

revoke execute on function public.handle_new_user() from public, anon, authenticated, service_role;

-- 5. Retire legacy client-callable draft RPC and create server-only Google attribution RPC
drop function if exists public.save_own_profile_utm(text, text, text, text);

create or replace function public.capture_google_profile_attribution(
  p_user_id uuid,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_referral_source text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_source text := nullif(pg_catalog.left(pg_catalog.btrim(pg_catalog.regexp_replace(p_utm_source, '[[:space:]<>]+', ' ', 'g')), 120), '');
  v_medium text := nullif(pg_catalog.left(pg_catalog.btrim(pg_catalog.regexp_replace(p_utm_medium, '[[:space:]<>]+', ' ', 'g')), 120), '');
  v_campaign text := nullif(pg_catalog.left(pg_catalog.btrim(pg_catalog.regexp_replace(p_utm_campaign, '[[:space:]<>]+', ' ', 'g')), 120), '');
  v_content text := nullif(pg_catalog.left(pg_catalog.btrim(pg_catalog.regexp_replace(p_utm_content, '[[:space:]<>]+', ' ', 'g')), 120), '');
  v_raw_referral text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_referral_source, '')));
  v_referral text := case
    when v_raw_referral in (
      'facebook', 'instagram', 'linkedin', 'google', 'recommendation', 'industry_event', 'other'
    ) then v_raw_referral
    else null
  end;
  v_now timestamptz := pg_catalog.statement_timestamp();
begin
  -- Atomically finalize first Google signup attribution (even when UTM and referral are NULL)
  -- using the durable protected attribution_finalized_at marker plus the 15-minute signup window.
  -- PostgreSQL rechecks the predicates after competing concurrent UPDATEs.
  update public.profiles as p
  set utm_source = v_source,
      utm_medium = v_medium,
      utm_campaign = v_campaign,
      utm_content = v_content,
      utm_captured_at = case when coalesce(v_source, v_medium, v_campaign, v_content) is not null then v_now end,
      referral_source = v_referral,
      attribution_finalized_at = v_now
  from auth.users as u
  where p.id = p_user_id and u.id = p.id
    and u.raw_app_meta_data ->> 'provider' = 'google'
    and u.created_at between v_now - interval '15 minutes' and v_now
    and p.attribution_finalized_at is null
    and p.utm_source is null and p.utm_medium is null
    and p.utm_campaign is null and p.utm_content is null
    and p.utm_captured_at is null and p.referral_source is null;

  return found;
end;
$function$;

revoke execute on function public.capture_google_profile_attribution(uuid, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.capture_google_profile_attribution(uuid, text, text, text, text, text)
  to service_role;

-- 6. Post-change atomic invariant assertions (fail-fast)
do $wm_utm_assert$
declare
  v_private_columns constant text[] := array[
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_captured_at',
    'referral_source',
    'attribution_finalized_at'
  ];
begin
  if not exists (
    select 1
    from pg_catalog.pg_attribute
    where attrelid = 'public.profiles'::regclass
      and attname = any (v_private_columns)
      and not attisdropped
    having pg_catalog.count(*) = 7
  ) then
    raise exception 'UTM_ASSERT_FAIL: Missing one or more UTM/referral/finalization columns on public.profiles.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_referral_source_check'
      and contype = 'c'
  ) then
    raise exception 'UTM_ASSERT_FAIL: Missing profiles_referral_source_check CHECK constraint.';
  end if;

  if exists (
    select 1
    from unnest(array['public', 'anon', 'authenticated']) as api(db_role)
    cross join (values
      ('SELECT', v_private_columns),
      ('INSERT', v_private_columns || array['created_at', 'role']),
      ('UPDATE', v_private_columns || array['created_at', 'id'])
    ) as protected(privilege, columns)
    cross join lateral unnest(protected.columns) as field(col)
    where has_column_privilege(api.db_role, 'public.profiles', field.col, protected.privilege)
      or has_table_privilege(api.db_role, 'public.profiles', 'DELETE, TRUNCATE')
  ) then
    raise exception 'UTM_ASSERT_FAIL: Unexpected inherited privileges on public.profiles.';
  end if;

  if exists (
    select 1
    from unnest(v_private_columns) as col
    where not has_column_privilege('service_role', 'public.profiles', col, 'SELECT')
  ) then
    raise exception 'UTM_ASSERT_FAIL: service_role missing SELECT on UTM/referral/finalization columns.';
  end if;

  if not has_column_privilege('authenticated', 'public.profiles', 'role', 'SELECT')
     or not has_column_privilege('authenticated', 'public.profiles', 'full_name', 'SELECT')
     or not has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')
     or not has_column_privilege('authenticated', 'public.profiles', 'phone', 'UPDATE')
     or not has_column_privilege('authenticated', 'public.profiles', 'contact_email', 'UPDATE')
  then
    raise exception 'UTM_ASSERT_FAIL: Required legacy profile privileges for authenticated were lost.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgfoid = 'public.handle_new_user()'::regprocedure
      and tgtype = 5 -- AFTER INSERT FOR EACH ROW
      and tgenabled in ('O', 'A')
      and tgqual is null
  ) then
    raise exception 'UTM_ASSERT_FAIL: Enabled auth.users AFTER INSERT trigger for handle_new_user() is required.';
  end if;

  if to_regprocedure('public.save_own_profile_utm(text,text,text,text)') is not null then
    raise exception 'UTM_ASSERT_FAIL: Legacy save_own_profile_utm RPC still exists.';
  end if;

  if has_function_privilege('public', 'public.handle_new_user()', 'EXECUTE')
     or has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE')
     or has_function_privilege('service_role', 'public.handle_new_user()', 'EXECUTE')
     or has_function_privilege('public', 'public.capture_google_profile_attribution(uuid,text,text,text,text,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.capture_google_profile_attribution(uuid,text,text,text,text,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.capture_google_profile_attribution(uuid,text,text,text,text,text)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.capture_google_profile_attribution(uuid,text,text,text,text,text)', 'EXECUTE')
  then
    raise exception 'UTM_ASSERT_FAIL: EXECUTE privileges on handle_new_user or capture_google_profile_attribution violated.';
  end if;

  if has_function_privilege('anon', 'public.is_app_admin()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.is_app_admin()', 'EXECUTE')
     or has_column_privilege('authenticated', 'public.company_certificates', 'admin_note', 'SELECT')
     or has_table_privilege('anon', 'public.auth_profile_errors', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
  then
    raise exception 'UTM_ASSERT_FAIL: P0-A, P0-B, or P1/P2 security invariant regressed.';
  end if;
end
$wm_utm_assert$;
