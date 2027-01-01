-- SEC.2.1C.1a.1 — EXECUTABLE ROLLBACK SQL
-- Restores the exact verified pre-migration definitions of public.handle_new_user()
-- and public.finalize_google_signup_attribution(...) (identical on STAGING and LIVE).
-- Historical rows in public.profiles are NOT modified by either apply or rollback.

BEGIN;

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.finalize_google_signup_attribution(
  p_user_id uuid,
  p_signup_proof_sha256 text,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_referral_source text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
SET lock_timeout TO '100ms'
AS $function$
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

REVOKE ALL ON FUNCTION public.finalize_google_signup_attribution(uuid, text, text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_google_signup_attribution(uuid, text, text, text, text, text, text)
  TO service_role;

COMMIT;
