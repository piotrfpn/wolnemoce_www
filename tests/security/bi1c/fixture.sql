-- BI.1C — Synthetic Local PostgreSQL 17 Fixture (disposable local DB ONLY)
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

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

CREATE TYPE public.user_role AS ENUM ('user', 'admin');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  role public.user_role NOT NULL DEFAULT 'user',
  full_name text NOT NULL DEFAULT '',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_captured_at timestamptz,
  referral_source text,
  attribution_finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_referral_source_check CHECK (
    referral_source IS NULL OR referral_source = ANY (ARRAY[
      'facebook', 'instagram', 'linkedin', 'google', 'recommendation', 'industry_event', 'other'
    ])
  )
);

-- Mirror exact LIVE/STAGING restricted grants
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, role, full_name, created_at) ON TABLE public.profiles TO anon, authenticated;
GRANT UPDATE (role, full_name) ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

-- Role-protection triggers mirroring LIVE/STAGING
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce((SELECT role = 'admin'::public.user_role FROM public.profiles WHERE id = auth.uid()), false);
$$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT current_user = 'postgres' OR public.is_admin();
$$;

CREATE OR REPLACE FUNCTION public.protect_profiles_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF public.is_app_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'id change forbidden'; END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN RAISE EXCEPTION 'role change forbidden'; END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'created_at change forbidden'; END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_profiles_role_trigger
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profiles_role();

-- Seed synthetic users
INSERT INTO public.profiles (id, role, full_name, utm_source, referral_source, attribution_finalized_at)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'user', 'Existing Answered', 'hist_utm', 'linkedin', '2026-12-01T10:00:00Z'),
  ('10000000-0000-0000-0000-000000000002', 'user', 'No Referral Yet', 'hist_utm_2', NULL, '2026-12-02T10:00:00Z'),
  ('10000000-0000-0000-0000-000000000003', 'user', 'Will Dismiss', NULL, NULL, '2026-12-03T10:00:00Z'),
  ('10000000-0000-0000-0000-000000000004', 'user', 'Race Target', NULL, NULL, '2026-12-04T10:00:00Z');
