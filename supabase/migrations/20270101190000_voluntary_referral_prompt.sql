-- BI.1C — Voluntary Referral Source After Login
-- Adds minimal column `referral_prompt_dismissed_at` and two hardened SECURITY DEFINER RPCs
-- allowing an authenticated user to view whether they should see the optional one-time
-- referral survey and to either save one allowlisted value or permanently dismiss it.
-- Preserves:
--   - zero direct SELECT/UPDATE grants on referral_source / referral_prompt_dismissed_at for anon/authenticated
--   - zero changes to attribution_finalized_at, utm_*, RLS policies, or role-protection triggers
--   - compatibility with handle_new_user() and finalize_google_signup_attribution()

BEGIN;

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_prompt_dismissed_at timestamptz;

REVOKE SELECT (referral_prompt_dismissed_at), UPDATE (referral_prompt_dismissed_at)
  ON TABLE public.profiles
  FROM PUBLIC, anon, authenticated;

GRANT SELECT (referral_prompt_dismissed_at), UPDATE (referral_prompt_dismissed_at)
  ON TABLE public.profiles
  TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_referral_prompt_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
SET lock_timeout TO '100ms'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_should_show boolean := false;
begin
  if v_uid is null then
    return pg_catalog.jsonb_build_object('should_show', false);
  end if;

  select (p.referral_source is null and p.referral_prompt_dismissed_at is null)
  into v_should_show
  from public.profiles as p
  where p.id = v_uid;

  return pg_catalog.jsonb_build_object('should_show', coalesce(v_should_show, false));
end;
$function$;

REVOKE ALL ON FUNCTION public.get_my_referral_prompt_status()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_referral_prompt_status()
  TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_my_referral_source(
  p_action text,
  p_referral_source text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
SET lock_timeout TO '100ms'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_action text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_action, '')));
  v_source text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_referral_source, '')));
  v_existing_referral text;
  v_existing_dismissed timestamptz;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if v_action not in ('save', 'dismiss') then
    raise exception 'Invalid referral prompt action' using errcode = '22023';
  end if;

  if v_action = 'save' then
    if v_source not in (
      'facebook',
      'instagram',
      'linkedin',
      'google',
      'recommendation',
      'industry_event',
      'other'
    ) then
      raise exception 'Invalid referral source' using errcode = '22023';
    end if;

    update public.profiles as p
    set referral_source = v_source
    where p.id = v_uid
      and p.referral_source is null
      and p.referral_prompt_dismissed_at is null;

    if found then
      return pg_catalog.jsonb_build_object('status', 'saved');
    end if;
  else
    update public.profiles as p
    set referral_prompt_dismissed_at = pg_catalog.now()
    where p.id = v_uid
      and p.referral_source is null
      and p.referral_prompt_dismissed_at is null;

    if found then
      return pg_catalog.jsonb_build_object('status', 'dismissed');
    end if;
  end if;

  -- Idempotent, race-safe resolution when row was missing, already answered, or already dismissed.
  select p.referral_source, p.referral_prompt_dismissed_at
  into v_existing_referral, v_existing_dismissed
  from public.profiles as p
  where p.id = v_uid;

  if not found then
    return pg_catalog.jsonb_build_object('status', 'no_profile');
  end if;

  if v_existing_referral is not null then
    return pg_catalog.jsonb_build_object('status', 'already_answered');
  end if;

  return pg_catalog.jsonb_build_object('status', 'already_dismissed');
end;
$function$;

REVOKE ALL ON FUNCTION public.submit_my_referral_source(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_my_referral_source(text, text)
  TO authenticated;

COMMIT;
