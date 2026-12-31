-- =============================================================================
-- WolneMoce — SEC.1RG.0B.1T: Minimal Synthetic Fixture (PostgreSQL 17)
-- =============================================================================
-- 100% synthetic schema & data replicating the confirmed LIVE/STAGING state of
-- public.service_requests and its authorization dependencies prior to applying
-- 20261230225832_harden_service_requests_insert_auth.sql.
--
-- ZERO production or staging records.
-- Must ONLY be executed inside a verified, isolated local PostgreSQL 17 test DB.
-- =============================================================================

-- 1. Supabase client & service roles (exact BYPASSRLS / INHERIT attributes)
DO $fix_roles$
DECLARE
  v_role text;
BEGIN
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role']
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = v_role) THEN
      EXECUTE pg_catalog.format('CREATE ROLE %I NOLOGIN NOINHERIT', v_role);
    END IF;
  END LOOP;

  ALTER ROLE anon INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ALTER ROLE authenticated INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ALTER ROLE service_role INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
END
$fix_roles$;

-- 2. Reset test objects cleanly inside the dedicated synthetic database
DROP TABLE IF EXISTS public.service_requests CASCADE;
DROP TABLE IF EXISTS public.companies CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP FUNCTION IF EXISTS public.user_owns_company(uuid);
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.set_updated_at();
DROP TYPE IF EXISTS public.user_role CASCADE;

-- 3. Realistic Supabase auth schema and auth.uid() / auth.jwt() model
CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION auth.jwt()
RETURNS jsonb
LANGUAGE sql
STABLE
AS $fn$
  SELECT COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim', true), ''),
    NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')
  )::jsonb;
$fn$;

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $fn$
  SELECT COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.sub', true), ''),
    (NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$fn$;

REVOKE ALL ON FUNCTION auth.jwt() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth.jwt() TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION auth.uid() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;

-- 4. Core types & tables (exact columns/types/defaults relevant to migration)
CREATE TYPE public.user_role AS ENUM ('admin', 'vendor', 'user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  email text,
  display_name text,
  phone text,
  role public.user_role NOT NULL DEFAULT 'user'::public.user_role,
  profile_completed boolean NOT NULL DEFAULT false,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  full_name text,
  contact_email text
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- Exact 12-column LIVE/STAGING public.service_requests schema
CREATE TABLE public.service_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  company_id uuid,
  industry text NOT NULL,
  proposed_service text NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending'::text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  admin_handled_at timestamptz,
  admin_handled_by uuid,
  admin_response_note text,
  CONSTRAINT service_requests_pkey PRIMARY KEY (id),
  CONSTRAINT service_requests_status_check CHECK (
    status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])
  ),
  CONSTRAINT service_requests_admin_handled_by_fkey
    FOREIGN KEY (admin_handled_by) REFERENCES public.profiles(id) ON DELETE SET NULL,
  CONSTRAINT service_requests_company_id_fkey
    FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE,
  CONSTRAINT service_requests_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

CREATE INDEX service_requests_admin_handled_at_idx
  ON public.service_requests USING btree (admin_handled_at DESC)
  WHERE (admin_handled_at IS NOT NULL);

ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;

-- 5. Helper & trigger functions matching LIVE/STAGING definitions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER set_service_requests_updated_at
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$fn$;

CREATE OR REPLACE FUNCTION public.user_owns_company(target_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.companies
    WHERE id = target_company_id
      AND user_id = auth.uid()
  );
$fn$;

REVOKE ALL PRIVILEGES ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO PUBLIC, anon, authenticated, service_role;

REVOKE ALL PRIVILEGES ON FUNCTION public.user_owns_company(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO PUBLIC, anon, authenticated, service_role;

-- 6. Pre-migration RLS policies on public.service_requests (exact LIVE/STAGING)
CREATE POLICY "service_requests_admin_all"
  ON public.service_requests
  AS PERMISSIVE
  FOR ALL
  TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "service_requests_owner_insert"
  ON public.service_requests
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "service_requests_owner_select"
  ON public.service_requests
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING ((auth.uid() = user_id));

-- 7. Pre-migration ACLs matching confirmed LIVE/STAGING state post-5dfa633:
--    postgres=arwdDxtm/postgres
--    anon=arwd/postgres
--    authenticated=arwd/postgres
--    service_role=arwdDxtm/postgres
REVOKE ALL PRIVILEGES ON TABLE public.service_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.service_requests TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.service_requests TO service_role;

-- Supporting table privileges (read-only/minimal; helper funcs are SECURITY DEFINER)
REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.profiles TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.companies FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.companies TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.companies TO service_role;

-- 8. 100% Synthetic seed data (User A, User B, Admin, Company A, Company B)
INSERT INTO public.profiles (id, email, display_name, role, full_name) VALUES
  ('11111111-1111-4111-8111-111111111111', 'user-a@synthetic.test', 'User A', 'user', 'Synthetic User A'),
  ('22222222-2222-4222-8222-222222222222', 'user-b@synthetic.test', 'User B', 'user', 'Synthetic User B'),
  ('99999999-9999-4999-8999-999999999999', 'admin@synthetic.test',  'Admin',  'admin', 'Synthetic Admin');

INSERT INTO public.companies (id, user_id, name, is_verified) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Synthetic Company A', true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'Synthetic Company B', true);

-- Baseline synthetic service_requests rows (including 1 historical NULL company_id row)
INSERT INTO public.service_requests (
  id, user_id, company_id, industry, proposed_service, reason, status, created_at, updated_at
) VALUES
  (
    'c1111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Obróbka CNC',
    'Baseline Request User A',
    'Synthetic baseline A',
    'pending',
    now() - interval '2 hours',
    now() - interval '2 hours'
  ),
  (
    'c2222222-2222-4222-8222-222222222222',
    '22222222-2222-4222-8222-222222222222',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'Spawanie',
    'Baseline Request User B',
    'Synthetic baseline B',
    'pending',
    now() - interval '2 hours',
    now() - interval '2 hours'
  ),
  (
    'c3333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111',
    NULL,
    'Logistyka',
    'Historical Null Company Request A',
    'Pre-existing nullable company_id record',
    'approved',
    now() - interval '3 days',
    now() - interval '3 days'
  );
