-- SEC.2.1C.1a.1 — Synthetic Local PostgreSQL 17 Fixture
-- Mirrors the verified STAGING/LIVE attribution schema, triggers, roles, ACLs,
-- and pre-migration function definitions. Used ONLY in disposable local PG17.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN;
  END IF;
END;
$$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS private;

CREATE TYPE public.user_role AS ENUM ('user', 'admin');

CREATE TABLE auth.users (
  id uuid PRIMARY KEY,
  instance_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  aud text,
  role text,
  email text,
  encrypted_password text,
  raw_app_meta_data jsonb DEFAULT '{}'::jsonb,
  raw_user_meta_data jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE private.google_signup_flow (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  proof_sha256 bytea NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL DEFAULT 'user',
  full_name text NOT NULL DEFAULT '',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_captured_at timestamptz,
  referral_source text,
  attribution_finalized_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;
GRANT SELECT (utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at, referral_source, attribution_finalized_at)
  ON TABLE public.profiles TO service_role;

-- Pre-migration handle_new_user() (exact verified STAGING/LIVE baseline)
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
    id, role, full_name,
    utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at,
    referral_source, attribution_finalized_at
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

  if not found and not exists (select 1 from public.profiles where id = new.id) then
    raise exception 'Profile was not created for the new Auth user';
  end if;
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Pre-migration finalize_google_signup_attribution() (exact verified baseline)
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

-- Stub capture_google_profile_attribution() (exact verified baseline)
CREATE OR REPLACE FUNCTION public.capture_google_profile_attribution(
  p_user_id uuid,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_referral_source text
)
RETURNS boolean
LANGUAGE sql
SET search_path TO ''
AS $function$
  select false;
$function$;

REVOKE ALL ON FUNCTION public.capture_google_profile_attribution(uuid, text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.capture_google_profile_attribution(uuid, text, text, text, text, text)
  TO service_role;

-- Seed one pre-existing historical profile with UTM (must stay untouched!)
INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'historical@example.test',
  '{"provider":"email"}'::jsonb,
  '{"full_name":"Historical User","utm_source":"historical_src","utm_medium":"historical_med","utm_campaign":"historical_cmp","utm_content":"historical_cnt","referral_source":"recommendation"}'::jsonb
);
