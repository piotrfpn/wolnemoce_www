SET LOCAL lock_timeout = '5s';
-- =============================================================================
-- WolneMoce — SPRINT 2A REV1 / P0-B: CORE AUTHORIZATION HARDENING
-- =============================================================================
-- Status: PREPARED FOR REVIEW — DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL
-- First target: wolnemoce-staging (ref: dakzrlicpmcinkvlmrgp)
-- Prerequisite: P0A_immediate_security_containment.sql applied & verified
--
-- Scope (REV1 Security Review Corrections):
--   1. Single source of truth for portal administrators: public.is_admin()
--      (profiles.id = auth.uid() AND profiles.role = 'admin').
--      Removed app_metadata admin bypass (zero active dependencies verified on staging;
--      guarantees immediate revocation even when a user still holds a valid JWT).
--      Never reads user_metadata. Never trusts current_user inside SECURITY DEFINER.
--   2. Explicit separation between portal admin (public.is_admin()) and trusted
--      system context (public.is_trusted_system_context(): service_role + direct
--      SQL Editor/migrations outside PostgREST client roles).
--   3. Strict row-level allowlist cascades (NEW IS NOT DISTINCT FROM v_expected)
--      with nested-safe save/restore of internal context and target-id binding:
--      - recalculate_firma_rating() -> protect_firmy_admin_fields() (ONLY rating_avg, reviews_count, updated_at)
--      - refresh_offer_featured_state() -> protect_oferty_admin_fields() (ONLY is_featured, featured_until, updated_at)
--   4. Hardened INSERT/UPDATE field protection on all 6 protected tables:
--      - profiles: narrow GoTrue signup carve-out (INSERT only, role='user'), lock id/role/created_at on UPDATE
--      - firmy: force registry_source/status/last_checked_at/raw_data defaults on INSERT; lock id/created_at on UPDATE
--      - oferty: lock id/created_at on UPDATE; keep all moderation/featured/counter protections
--      - firma_opinie: SET search_path=''; lock id/created_at on UPDATE
--      - firma_verification_requests: SET search_path=''; force payment_status='not_required',
--        price_amount=NULL, currency='PLN', billing_provider=NULL, billing_provider_payment_id=NULL,
--        requested_at=now() on INSERT
--      - oferta_promotions: RLS already restricts writes exclusively to is_app_admin();
--        add REVOKE TRUNCATE across all 6 tables (RLS does not guard TRUNCATE).
--   5. verify_review_collaboration(): SET search_path='', uses hardened is_app_admin(),
--      retains P0-A EXECUTE restriction (service_role / postgres only).
--   6. increment_offer_views() & increment_offer_inquiries(): NOT dropped; remain callable
--      by service_role/admin, while unprivileged client manipulation is blocked by
--      protect_oferty_admin_fields().
-- =============================================================================

-- 1. Preflight guard (fail-fast if objects or P0-A containment are missing)
do $wm_p0b_guard$
begin
  if to_regclass('public.profiles') is null
     or to_regclass('public.firmy') is null
     or to_regclass('public.oferty') is null
     or to_regclass('public.firma_opinie') is null
     or to_regclass('public.firma_verification_requests') is null
     or to_regclass('public.oferta_promotions') is null
     or to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.is_app_admin()') is null
  then
    raise exception 'P0B_GUARD_FAIL: Missing expected BASELINE V1 tables or functions.';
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
  then
    raise exception 'P0B_GUARD_FAIL: Apply and verify P0-A containment before P0-B.';
  end if;
end
$wm_p0b_guard$;

-- -----------------------------------------------------------------------------
-- 2. Separation of Trusted System Context vs Portal Administrator
-- -----------------------------------------------------------------------------
create or replace function public.is_trusted_system_context()
returns boolean
language sql
stable
set search_path = ''
as $function$
  with ctx as (
    select
      coalesce(nullif(pg_catalog.current_setting('role', true), ''), 'none') as cfg_role,
      coalesce(
        nullif(auth.jwt() ->> 'role', ''),
        nullif(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
        ''
      ) as jwt_role
  )
  select
    case
      -- Any PostgREST client role (anon or authenticated) is NEVER a trusted system context.
      when cfg_role in ('anon', 'authenticated') or jwt_role in ('anon', 'authenticated') then false

      -- Server-side service_role (supports both opaque sb_secret_ keys and legacy JWT).
      when cfg_role = 'service_role' or jwt_role = 'service_role' then true

      -- Direct database operator (SQL Editor / migrations as postgres or supabase_admin)
      -- strictly outside PostgREST / impersonated client roles.
      when session_user in ('postgres', 'supabase_admin')
        and cfg_role in ('none', 'postgres', 'supabase_admin')
        and jwt_role = ''
      then true

      -- Deny by default (including supabase_auth_admin, authenticator without SET ROLE, unknown roles).
      else false
    end
  from ctx;
$function$;

-- Not SECURITY DEFINER (no advisor warning); required by is_app_admin() in authenticated RLS policies.
revoke execute on function public.is_trusted_system_context() from public, anon;
grant execute on function public.is_trusted_system_context() to authenticated, service_role;

create or replace function public.is_app_admin()
returns boolean
language sql
stable
set search_path = ''
as $function$
  with ctx as (
    select
      coalesce(nullif(pg_catalog.current_setting('role', true), ''), 'none') as cfg_role,
      coalesce(
        nullif(auth.jwt() ->> 'role', ''),
        nullif(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
        ''
      ) as jwt_role
  )
  select
    case
      -- 1. Anonymous API traffic is unconditionally denied.
      when cfg_role = 'anon' or jwt_role = 'anon' then false

      -- 2. Trusted system/backend operations (service_role, SQL Editor, migrations).
      when public.is_trusted_system_context() then true

      -- 3. Portal administrator: single source of truth = public.profiles.role = 'admin'
      --    via SECURITY DEFINER public.is_admin(). Immediate revocation even with valid JWT.
      --    NEVER trusts app_metadata or user_metadata.
      when cfg_role = 'authenticated' or jwt_role = 'authenticated' then
        public.is_admin()

      -- 4. Deny by default.
      else false
    end
  from ctx;
$function$;

revoke execute on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Hardened public.protect_profiles_role()
-- -----------------------------------------------------------------------------
create or replace function public.protect_profiles_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  -- Narrow, strictly scoped carve-out for GoTrue Auth signup trigger
  -- (auth.users AFTER INSERT -> public.handle_new_user() -> INSERT INTO public.profiles).
  if tg_op = 'INSERT'
    and session_user = 'supabase_auth_admin'
    and coalesce(nullif(pg_catalog.current_setting('role', true), ''), 'none') = 'none'
    and pg_catalog.pg_trigger_depth() >= 2
    and new.role = 'user'::public.user_role
  then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.id is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własny profil.';
    end if;

    if new.role is distinct from 'user'::public.user_role then
      raise exception 'Tylko administrator może utworzyć profil z podwyższoną rolą.';
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Zmiana identyfikatora profilu jest niedozwolona.';
    end if;

    if new.role is distinct from old.role then
      raise exception 'Tylko administrator może zmienić rolę użytkownika.';
    end if;

    if new.created_at is distinct from old.created_at then
      raise exception 'Zmiana daty utworzenia profilu jest niedozwolona.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 4. Strict Allowlist Cascade: recalculate_firma_rating() + protect_firmy_admin_fields()
-- -----------------------------------------------------------------------------
create or replace function public.recalculate_firma_rating(p_firma_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_avg numeric(3,2);
  v_count integer;
  v_prev_op text;
  v_prev_target text;
begin
  select coalesce(pg_catalog.round(pg_catalog.avg(rating)::numeric, 2), 0),
         pg_catalog.count(*)::integer
  into v_avg, v_count
  from public.firma_opinie
  where reviewed_firma_id = p_firma_id
    and moderation_status = 'published'::public.wm_moderation_status;

  -- Save prior context to safely support nested operations and restore on error.
  v_prev_op := coalesce(pg_catalog.current_setting('wolnemoce.internal_op', true), '');
  v_prev_target := coalesce(pg_catalog.current_setting('wolnemoce.internal_target', true), '');

  perform pg_catalog.set_config('wolnemoce.internal_op', 'recalculate_firma_rating', true);
  perform pg_catalog.set_config('wolnemoce.internal_target', coalesce(p_firma_id::text, ''), true);
  begin
    update public.firmy
    set rating_avg = v_avg,
        reviews_count = v_count,
        updated_at = pg_catalog.now()
    where id = p_firma_id;
  exception when others then
    perform pg_catalog.set_config('wolnemoce.internal_op', v_prev_op, true);
    perform pg_catalog.set_config('wolnemoce.internal_target', v_prev_target, true);
    raise;
  end;

  perform pg_catalog.set_config('wolnemoce.internal_op', v_prev_op, true);
  perform pg_catalog.set_config('wolnemoce.internal_target', v_prev_target, true);
end;
$function$;

revoke execute on function public.recalculate_firma_rating(uuid) from public, anon, authenticated;
grant execute on function public.recalculate_firma_rating(uuid) to service_role;

create or replace function public.protect_firmy_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_expected public.firmy;
begin
  if public.is_app_admin() then
    return new;
  end if;

  -- Strict whole-row allowlist for rating aggregate cascade ONLY:
  -- Requires ALL FOUR conditions simultaneously:
  --   1) UPDATE operation from nested trigger cascade (pg_trigger_depth() >= 2; direct API UPDATE is depth 1)
  --   2) Internal op context set by restricted SECURITY DEFINER recalculate_firma_rating()
  --   3) Exact target row ID match (prevents cross-row piggybacking in nested ops)
  --   4) Whole-row equality NEW IS NOT DISTINCT FROM OLD except rating_avg, reviews_count, updated_at
  -- Trigger order check: protect_firmy_admin_fields_trigger runs BEFORE set_firmy_updated_at
  -- and update_firmy_search_vector_trigger does not fire for these 3 columns.
  if tg_op = 'UPDATE'
    and pg_catalog.pg_trigger_depth() >= 2
    and pg_catalog.current_setting('wolnemoce.internal_op', true) = 'recalculate_firma_rating'
    and pg_catalog.current_setting('wolnemoce.internal_target', true) = old.id::text
  then
    v_expected := old;
    v_expected.rating_avg := new.rating_avg;
    v_expected.reviews_count := new.reviews_count;
    v_expected.updated_at := new.updated_at;
    if new is not distinct from v_expected then
      return new;
    end if;
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własny profil firmy.';
    end if;

    new.current_plan_code := 'vendor_free';
    new.subscription_valid_until := null;
    new.verification_status := 'not_verified'::public.wm_verification_status;
    new.is_verified := false;
    new.verified_at := null;
    new.verified_by := null;
    new.registry_source := null;
    new.registry_status := null;
    new.registry_last_checked_at := null;
    new.registry_raw_data := '{}'::jsonb;
    new.rating_avg := 0;
    new.reviews_count := 0;
    new.created_at := pg_catalog.now();

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Zmiana identyfikatora firmy jest niedozwolona.';
    end if;

    if new.created_at is distinct from old.created_at then
      raise exception 'Zmiana daty utworzenia firmy jest niedozwolona.';
    end if;

    if new.user_id is distinct from old.user_id then
      raise exception 'Zmiana właściciela firmy jest niedozwolona.';
    end if;

    if new.current_plan_code is distinct from old.current_plan_code then
      raise exception 'Tylko administrator może zmienić plan firmy.';
    end if;

    if new.subscription_valid_until is distinct from old.subscription_valid_until then
      raise exception 'Tylko administrator może zmienić ważność subskrypcji.';
    end if;

    if new.verification_status is distinct from old.verification_status
      or new.is_verified is distinct from old.is_verified
      or new.verified_at is distinct from old.verified_at
      or new.verified_by is distinct from old.verified_by then
      raise exception 'Tylko administrator może zmienić status weryfikacji firmy.';
    end if;

    if new.registry_source is distinct from old.registry_source
      or new.registry_status is distinct from old.registry_status
      or new.registry_last_checked_at is distinct from old.registry_last_checked_at
      or new.registry_raw_data is distinct from old.registry_raw_data then
      raise exception 'Tylko administrator lub system może zmienić pola weryfikacji rejestrowej.';
    end if;

    if new.rating_avg is distinct from old.rating_avg
      or new.reviews_count is distinct from old.reviews_count then
      raise exception 'Tylko system może zmienić agregaty ocen.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 5. Strict Allowlist Cascade: refresh_offer_featured_state() + protect_oferty_admin_fields()
-- -----------------------------------------------------------------------------
create or replace function public.refresh_offer_featured_state(p_oferta_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_until timestamptz;
  v_prev_op text;
  v_prev_target text;
begin
  select pg_catalog.max(ends_at) into v_until
  from public.oferta_promotions
  where oferta_id = p_oferta_id
    and status = 'active'::public.wm_promotion_status
    and payment_status in ('paid'::public.wm_payment_status, 'not_required'::public.wm_payment_status)
    and starts_at <= pg_catalog.now()
    and ends_at >= pg_catalog.now();

  v_prev_op := coalesce(pg_catalog.current_setting('wolnemoce.internal_op', true), '');
  v_prev_target := coalesce(pg_catalog.current_setting('wolnemoce.internal_target', true), '');

  perform pg_catalog.set_config('wolnemoce.internal_op', 'refresh_offer_featured_state', true);
  perform pg_catalog.set_config('wolnemoce.internal_target', coalesce(p_oferta_id::text, ''), true);
  begin
    update public.oferty
    set is_featured = (v_until is not null),
        featured_until = v_until,
        updated_at = pg_catalog.now()
    where id = p_oferta_id;
  exception when others then
    perform pg_catalog.set_config('wolnemoce.internal_op', v_prev_op, true);
    perform pg_catalog.set_config('wolnemoce.internal_target', v_prev_target, true);
    raise;
  end;

  perform pg_catalog.set_config('wolnemoce.internal_op', v_prev_op, true);
  perform pg_catalog.set_config('wolnemoce.internal_target', v_prev_target, true);
end;
$function$;

revoke execute on function public.refresh_offer_featured_state(uuid) from public, anon, authenticated;
grant execute on function public.refresh_offer_featured_state(uuid) to service_role;

create or replace function public.protect_oferty_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_limit integer;
  v_active_count integer;
  v_expected public.oferty;
begin
  if public.is_app_admin() then
    if tg_op = 'UPDATE'
       and new.moderation_status = 'published'::public.wm_moderation_status
       and old.moderation_status is distinct from 'published'::public.wm_moderation_status
       and new.published_at is null
    then
      new.published_at := pg_catalog.now();
    end if;
    return new;
  end if;

  -- Strict whole-row allowlist for offer promotion featured-state cascade ONLY:
  -- ONLY is_featured, featured_until, updated_at may change, strictly for target oferta_id,
  -- strictly at pg_trigger_depth() >= 2 with context set by restricted refresh_offer_featured_state().
  if tg_op = 'UPDATE'
    and pg_catalog.pg_trigger_depth() >= 2
    and pg_catalog.current_setting('wolnemoce.internal_op', true) = 'refresh_offer_featured_state'
    and pg_catalog.current_setting('wolnemoce.internal_target', true) = old.id::text
  then
    v_expected := old;
    v_expected.is_featured := new.is_featured;
    v_expected.featured_until := new.featured_until;
    v_expected.updated_at := new.updated_at;
    if new is not distinct from v_expected then
      return new;
    end if;
  end if;

  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.firmy f
      where f.id = new.firma_id and f.user_id = auth.uid()
    ) then
      raise exception 'Możesz tworzyć oferty tylko dla własnej firmy.';
    end if;

    select p.max_active_offers into v_limit
    from public.get_current_plan_for_firma(new.firma_id) p
    limit 1;

    if v_limit is not null then
      select pg_catalog.count(*) into v_active_count
      from public.oferty o
      where o.firma_id = new.firma_id
        and o.status_display = 'aktywna'::public.wm_offer_status_display
        and o.moderation_status in ('pending'::public.wm_moderation_status, 'published'::public.wm_moderation_status)
        and o.valid_until >= current_date;

      if v_active_count >= v_limit then
        raise exception 'Osiągnięto limit aktywnych ofert dla bieżącego planu.';
      end if;
    end if;

    new.moderation_status := 'pending'::public.wm_moderation_status;
    new.verified := false;
    new.is_featured := false;
    new.featured_until := null;
    new.views_count := 0;
    new.inquiries_count := 0;
    new.published_at := null;
    new.created_at := pg_catalog.now();

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Zmiana identyfikatora oferty jest niedozwolona.';
    end if;

    if new.created_at is distinct from old.created_at then
      raise exception 'Zmiana daty utworzenia oferty jest niedozwolona.';
    end if;

    if new.firma_id is distinct from old.firma_id then
      raise exception 'Zmiana firmy przypisanej do oferty jest niedozwolona.';
    end if;

    if new.moderation_status is distinct from old.moderation_status then
      raise exception 'Tylko administrator może zmienić status moderacji.';
    end if;

    if new.verified is distinct from old.verified then
      raise exception 'Tylko administrator może zmienić status weryfikacji oferty.';
    end if;

    if new.is_featured is distinct from old.is_featured
      or new.featured_until is distinct from old.featured_until then
      raise exception 'Tylko administrator lub system może zmienić pola promocji oferty.';
    end if;

    if new.views_count is distinct from old.views_count
      or new.inquiries_count is distinct from old.inquiries_count then
      raise exception 'Tylko system może zmienić liczniki.';
    end if;

    if new.published_at is distinct from old.published_at then
      raise exception 'Tylko administrator może zmienić datę publikacji.';
    end if;

    if old.status_display <> 'aktywna'::public.wm_offer_status_display
       and new.status_display = 'aktywna'::public.wm_offer_status_display
    then
      select p.max_active_offers into v_limit
      from public.get_current_plan_for_firma(new.firma_id) p
      limit 1;

      if v_limit is not null then
        select pg_catalog.count(*) into v_active_count
        from public.oferty o
        where o.firma_id = new.firma_id
          and o.id <> old.id
          and o.status_display = 'aktywna'::public.wm_offer_status_display
          and o.moderation_status in ('pending'::public.wm_moderation_status, 'published'::public.wm_moderation_status)
          and o.valid_until >= current_date;

        if v_active_count >= v_limit then
          raise exception 'Osiągnięto limit aktywnych ofert dla bieżącego planu.';
        end if;
      end if;
    end if;

    return new;
  end if;

  return new;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 6. Hardened public.protect_firma_opinie_admin_fields()
-- -----------------------------------------------------------------------------
create or replace function public.protect_firma_opinie_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.reviewer_user_id is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własną opinię.';
    end if;

    if new.reviewer_firma_id is not null and not exists (
      select 1 from public.firmy f
      where f.id = new.reviewer_firma_id and f.user_id = auth.uid()
    ) then
      raise exception 'Firma wystawiająca opinię musi należeć do bieżącego użytkownika.';
    end if;

    if new.reviewer_firma_id is not null and new.reviewer_firma_id = new.reviewed_firma_id then
      raise exception 'Nie możesz wystawić opinii własnej firmie.';
    end if;

    new.moderation_status := 'pending'::public.wm_moderation_status;
    new.published_at := null;
    new.admin_note := null;
    new.verified_collaboration := false;
    new.collaboration_status := 'unverified'::public.wm_collaboration_status;
    new.collaboration_verification_method := null;
    new.collaboration_verified_at := null;
    new.collaboration_verified_by := null;
    new.collaboration_reference_type := null;
    new.collaboration_reference_id := null;
    new.collaboration_evidence_note := null;
    new.collaboration_evidence_data := '{}'::jsonb;
    new.created_at := pg_catalog.now();

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Zmiana identyfikatora opinii jest niedozwolona.';
    end if;

    if new.created_at is distinct from old.created_at then
      raise exception 'Zmiana daty utworzenia opinii jest niedozwolona.';
    end if;

    if new.reviewer_user_id is distinct from old.reviewer_user_id
      or new.reviewed_firma_id is distinct from old.reviewed_firma_id
      or new.reviewer_firma_id is distinct from old.reviewer_firma_id then
      raise exception 'Zmiana pól własności opinii jest niedozwolona.';
    end if;

    if new.moderation_status is distinct from old.moderation_status
      or new.published_at is distinct from old.published_at
      or new.admin_note is distinct from old.admin_note then
      raise exception 'Tylko administrator może zmienić pola moderacji opinii.';
    end if;

    if new.verified_collaboration is distinct from old.verified_collaboration
      or new.collaboration_status is distinct from old.collaboration_status
      or new.collaboration_verification_method is distinct from old.collaboration_verification_method
      or new.collaboration_verified_at is distinct from old.collaboration_verified_at
      or new.collaboration_verified_by is distinct from old.collaboration_verified_by
      or new.collaboration_reference_type is distinct from old.collaboration_reference_type
      or new.collaboration_reference_id is distinct from old.collaboration_reference_id
      or new.collaboration_evidence_note is distinct from old.collaboration_evidence_note
      or new.collaboration_evidence_data is distinct from old.collaboration_evidence_data then
      raise exception 'Tylko administrator może zmienić pola potwierdzenia współpracy.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 7. Hardened public.protect_firma_verification_requests_fields()
--    Closes INSERT gap for billing/payment columns confirmed in live audit.
-- -----------------------------------------------------------------------------
create or replace function public.protect_firma_verification_requests_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.requested_by is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własny wniosek o weryfikację.';
    end if;

    if not exists (
      select 1 from public.firmy f
      where f.id = new.firma_id and f.user_id = auth.uid()
    ) then
      raise exception 'Wniosek o weryfikację musi dotyczyć Twojej firmy.';
    end if;

    new.status := 'pending'::public.wm_verification_status;
    new.payment_status := 'not_required'::public.wm_payment_status;
    new.price_amount := null;
    new.currency := 'PLN';
    new.billing_provider := null;
    new.billing_provider_payment_id := null;
    new.requested_at := pg_catalog.now();
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.admin_note := null;
    new.created_at := pg_catalog.now();

    return new;
  end if;

  if tg_op = 'UPDATE' then
    raise exception 'Tylko administrator może aktualizować wnioski o weryfikację.';
  end if;

  return new;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 8. Hardened public.verify_review_collaboration(...) (retains P0-A EXECUTE lock)
-- -----------------------------------------------------------------------------
create or replace function public.verify_review_collaboration(
  p_review_id uuid,
  p_method public.wm_collaboration_verification_method,
  p_reference_type text default null::text,
  p_reference_id uuid default null::uuid,
  p_note text default null::text,
  p_evidence_data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_app_admin() then
    raise exception 'Tylko administrator może potwierdzić współpracę przy opinii.';
  end if;

  update public.firma_opinie
  set verified_collaboration = true,
      collaboration_status = 'verified'::public.wm_collaboration_status,
      collaboration_verification_method = p_method,
      collaboration_verified_at = pg_catalog.now(),
      collaboration_verified_by = auth.uid(),
      collaboration_reference_type = p_reference_type,
      collaboration_reference_id = p_reference_id,
      collaboration_evidence_note = p_note,
      collaboration_evidence_data = coalesce(p_evidence_data, '{}'::jsonb),
      updated_at = pg_catalog.now()
  where id = p_review_id;
end;
$function$;

revoke execute on function public.verify_review_collaboration(
  uuid, public.wm_collaboration_verification_method, text, uuid, text, jsonb
) from public, anon, authenticated;

grant execute on function public.verify_review_collaboration(
  uuid, public.wm_collaboration_verification_method, text, uuid, text, jsonb
) to service_role;

-- -----------------------------------------------------------------------------
-- 9. Revoke TRUNCATE from PUBLIC/anon/authenticated on the 6 protected tables
--    (RLS never guards TRUNCATE; clients never legitimately truncate tables).
-- -----------------------------------------------------------------------------
revoke truncate on table
  public.profiles,
  public.firmy,
  public.oferty,
  public.firma_opinie,
  public.firma_verification_requests,
  public.oferta_promotions
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 10. Post-change atomic invariant assertions (fail-fast)
-- -----------------------------------------------------------------------------
do $wm_p0b_assert$
declare
  v_fn_body_no_comments text;
begin
  if has_function_privilege('public', 'public.is_app_admin()', 'EXECUTE')
     or has_function_privilege('anon', 'public.is_app_admin()', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.is_app_admin()', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.is_app_admin()', 'EXECUTE')
  then
    raise exception 'P0B_ASSERT_FAIL: is_app_admin() EXECUTE privileges violated.';
  end if;

  if has_function_privilege('anon', 'public.recalculate_firma_rating(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.recalculate_firma_rating(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.refresh_offer_featured_state(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.refresh_offer_featured_state(uuid)', 'EXECUTE')
  then
    raise exception 'P0B_ASSERT_FAIL: Internal cascade helpers remain executable by API clients.';
  end if;

  if exists (
    select 1
    from unnest(array['profiles','firmy','oferty','firma_opinie','firma_verification_requests','oferta_promotions']) as t
    cross join unnest(array['public','anon','authenticated']) as r
    where has_table_privilege(r, 'public.' || t, 'TRUNCATE')
  ) then
    raise exception 'P0B_ASSERT_FAIL: TRUNCATE privilege still granted to client role on protected table.';
  end if;

  -- Strip SQL line comments (-- ...) and block comments (/* ... */) before inspecting
  -- executable code so explanatory comments never cause false assertion failures.
  v_fn_body_no_comments := pg_catalog.regexp_replace(
    pg_catalog.regexp_replace(
      pg_catalog.pg_get_functiondef('public.is_app_admin()'::regprocedure),
      '--[^\r\n]*', '', 'g'
    ),
    '/\*([^*]|\*+[^*/])*\*+/', '', 'g'
  );

  if v_fn_body_no_comments ilike '%current_user%'
     or v_fn_body_no_comments ilike '%app_metadata%'
     or v_fn_body_no_comments ilike '%user_metadata%'
  then
    raise exception 'P0B_ASSERT_FAIL: Executable body of is_app_admin() must not reference current_user, app_metadata, or user_metadata.';
  end if;
end
$wm_p0b_assert$;
