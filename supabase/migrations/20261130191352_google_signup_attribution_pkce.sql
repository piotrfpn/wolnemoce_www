-- Apply as one transaction. GoTrue v2.199.0 OAuth/PKCE behavior was reviewed.
set local lock_timeout = '5s';

create schema private;
revoke all on schema private from public, anon, authenticated, service_role;

create table private.google_signup_flow (
  user_id uuid primary key references auth.users (id) on delete cascade,
  proof_sha256 bytea not null check (pg_catalog.octet_length(proof_sha256) = 32),
  expires_at timestamptz not null
);

alter table private.google_signup_flow enable row level security;
revoke all on table private.google_signup_flow from public, anon, authenticated, service_role;

create function private.remember_google_signup_flow()
returns trigger
language plpgsql
security definer
set search_path = ''
set lock_timeout = '100ms'
as $function$
declare
  v_proof_sha256 bytea;
begin
  -- GoTrue v2.199.0 attaches the PKCE flow to the new user before committing
  -- the transaction that inserted auth.users. This deferred trigger sees both.
  select case when pg_catalog.regexp_count(r.query, '(?:^|&)utm_signup_hash=') = 1 then
    pg_catalog.sha256(pg_catalog.convert_to(
      f.auth_code || ':' || (pg_catalog.regexp_match(
        r.query, '(?:^|&)utm_signup_hash=([0-9a-f]{64})(?:&|$)'
      ))[1], 'UTF8'
    )) end
    into strict v_proof_sha256
    from auth.flow_state as f
    cross join lateral (
      select pg_catalog.split_part(pg_catalog.split_part(f.referrer, '#', 1), '?', 2) as query
    ) as r
    where f.user_id = new.id
      and f.authentication_method = 'oauth'
      and f.provider_type = 'google'
      and nullif(f.code_challenge, '') is not null
      and nullif(f.auth_code, '') is not null
      and f.auth_code_issued_at is not null;

  if v_proof_sha256 is not null then
    insert into private.google_signup_flow (user_id, proof_sha256, expires_at)
    values (new.id, v_proof_sha256, pg_catalog.clock_timestamp() + interval '10 minutes');
  end if;

  return new;
exception
  when others then
    -- Skip ordinary attribution errors. PostgreSQL OTHERS excludes
    -- query_canceled and assert_failure, and cannot catch session termination.
    raise log 'Google signup attribution proof unavailable (SQLSTATE %)', sqlstate;
    return new;
end;
$function$;

revoke all on function private.remember_google_signup_flow()
  from public, anon, authenticated, service_role;

create constraint trigger remember_google_signup_flow
  after insert on auth.users
  deferrable initially deferred
  for each row
  when ((new.raw_app_meta_data ->> 'provider') = 'google')
  execute function private.remember_google_signup_flow();

-- Keep the old API callable for in-flight clients and cached schema metadata.
-- Its previous write path is disabled as soon as the migration commits.
create or replace function public.capture_google_profile_attribution(
  p_user_id uuid,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_referral_source text
) returns boolean
language sql
security invoker
set search_path = ''
as $function$
  select false;
$function$;

revoke all on function public.capture_google_profile_attribution(uuid, text, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.capture_google_profile_attribution(uuid, text, text, text, text, text)
  to service_role;

create function public.finalize_google_signup_attribution(
  p_user_id uuid,
  p_signup_proof_sha256 text,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_referral_source text
) returns boolean
language plpgsql
security definer
set search_path = ''
set lock_timeout = '100ms'
as $function$
declare
  v_proof_sha256 bytea;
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
  if p_signup_proof_sha256 is null or p_signup_proof_sha256 !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  v_proof_sha256 := pg_catalog.decode(p_signup_proof_sha256, 'hex');

  update public.profiles as p
  set utm_source = v_source,
      utm_medium = v_medium,
      utm_campaign = v_campaign,
      utm_content = v_content,
      utm_captured_at = case when coalesce(v_source, v_medium, v_campaign, v_content) is not null then v_now end,
      referral_source = v_referral,
      attribution_finalized_at = v_now
  where p.id = p_user_id
    and p.attribution_finalized_at is null
    and p.utm_source is null and p.utm_medium is null
    and p.utm_campaign is null and p.utm_content is null
    and p.utm_captured_at is null and p.referral_source is null
    and exists (
      select 1
      from private.google_signup_flow as f
      where f.user_id = p.id
        and f.proof_sha256 = v_proof_sha256
        and f.expires_at > pg_catalog.clock_timestamp()
    );

  if not found then
    return false;
  end if;

  delete from private.google_signup_flow
  where user_id = p_user_id and proof_sha256 = v_proof_sha256;

  return true;
end;
$function$;

revoke all on function public.finalize_google_signup_attribution(uuid, text, text, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.finalize_google_signup_attribution(uuid, text, text, text, text, text, text)
  to service_role;
