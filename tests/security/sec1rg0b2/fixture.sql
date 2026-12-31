-- =============================================================================
-- WolneMoce — SEC.1RG.0B.2B: Minimal Synthetic Fixture for EXPAND (PostgreSQL 17)
-- =============================================================================
-- 100% synthetic schema & data replicating the confirmed LIVE/STAGING baseline
-- prior to applying 20261231142115_companies_public_projection_expand.sql.
--
-- CLUSTER ROLE SAFETY:
--   PostgreSQL roles are cluster-wide. This fixture NEVER executes CREATE ROLE,
--   ALTER ROLE, or DROP ROLE (preserving sec1rg0b1t_test on the same cluster).
--   Existence and exact attributes of anon, authenticated, and service_role
--   are verified fail-closed as a mandatory precondition.
--
-- ZERO production or staging records.
-- Must ONLY be executed inside a verified, dedicated local PG 17 database
-- (e.g. sec1rg0b2_test; NEVER sec1rg0b1t_test).
-- =============================================================================

-- 1. Precondition: verify required cluster roles already exist with exact
--    expected attributes (ZERO global role mutations)
DO $verify_roles$
DECLARE
  v_role_cnt integer;
BEGIN
  SELECT pg_catalog.count(*)
  INTO v_role_cnt
  FROM pg_catalog.pg_roles
  WHERE rolname IN ('anon', 'authenticated', 'service_role');

  IF v_role_cnt <> 3 THEN
    RAISE EXCEPTION 'FIXTURE_ROLE_PRECONDITION_FAIL: Required cluster roles (anon, authenticated, service_role) must already exist (found %).', v_role_cnt;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles
    WHERE (rolname IN ('anon', 'authenticated') AND (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR NOT rolinherit))
       OR (rolname = 'service_role' AND (rolsuper OR rolcreaterole OR rolcreatedb OR NOT rolbypassrls OR NOT rolinherit))
  ) THEN
    RAISE EXCEPTION 'FIXTURE_ROLE_PRECONDITION_FAIL: Unexpected cluster role attributes for anon/authenticated/service_role.';
  END IF;
END
$verify_roles$;

-- 2. Reset test objects cleanly inside sec1rg0b2_test in exact dependency order
--    (NO DROP FUNCTION CASCADE; safely handles pre-EXPAND, post-EXPAND, and
--     aborted mid-test database states)
DO $drop_dep_policies$
BEGIN
  IF pg_catalog.to_regclass('public.company_project_images') IS NOT NULL THEN
    DROP POLICY IF EXISTS "company_project_images_public_select_published" ON public.company_project_images;
  END IF;
  IF pg_catalog.to_regclass('public.company_projects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "company_projects_public_select_published" ON public.company_projects;
  END IF;
END
$drop_dep_policies$;

DROP VIEW IF EXISTS public.public_companies;
DROP FUNCTION IF EXISTS public.is_company_verified(uuid);
DROP FUNCTION IF EXISTS public.check_company_tax_identifier_status(text, text, text, uuid);
DROP FUNCTION IF EXISTS public.get_my_sent_inquiry_companies(uuid[]);
DROP TABLE IF EXISTS public.company_project_images;
DROP TABLE IF EXISTS public.company_projects;
DROP TABLE IF EXISTS public.inquiries;
DROP TABLE IF EXISTS public.offers;
DROP TABLE IF EXISTS public.companies;
DROP TABLE IF EXISTS public.profiles;
DROP FUNCTION IF EXISTS public.prevent_company_self_verification();
DROP FUNCTION IF EXISTS public.is_app_admin();
DROP FUNCTION IF EXISTS public.is_trusted_system_context();
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.set_updated_at();
DROP TYPE IF EXISTS public.offer_status;
DROP TYPE IF EXISTS public.user_role;

-- Replicate LIVE/STAGING database-scoped DEFAULT PRIVILEGES for role postgres in public
-- (grants Dxtm automatically on new tables/views unless explicitly revoked!)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES TO anon, authenticated, service_role;

-- 3. Auth schema & helpers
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

-- 4. Core types & tables (exact 36-column LIVE/STAGING public.companies)
CREATE TYPE public.user_role AS ENUM ('admin', 'vendor', 'user');
CREATE TYPE public.offer_status AS ENUM ('draft', 'pending', 'active', 'rejected', 'archived');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  email text,
  role public.user_role NOT NULL DEFAULT 'user'::public.user_role
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.companies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nip text,
  name text NOT NULL,
  description text,
  industry text,
  location_voivodeship text,
  location_city text,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  service_types text[] NOT NULL DEFAULT '{}'::text[],
  industries text[] NOT NULL DEFAULT '{}'::text[],
  website_url text,
  presentation_path text,
  presentation_file_name text,
  presentation_mime_type text,
  presentation_size_bytes bigint,
  presentation_uploaded_at timestamptz,
  slug text,
  plan text NOT NULL DEFAULT 'free'::text,
  regon text,
  location_postal_code text,
  location_street text,
  location_full_address text,
  krs text,
  legal_form text,
  business_status text,
  primary_pkd text,
  pkd_codes jsonb DEFAULT '[]'::jsonb,
  custom_active_pending_offer_limit integer,
  country_code text NOT NULL DEFAULT 'PL'::text,
  tax_id text,
  registration_number text,
  registered_address text,
  verification_method text NOT NULL DEFAULT 'manual'::text,
  CONSTRAINT companies_pkey PRIMARY KEY (id),
  CONSTRAINT companies_nip_key UNIQUE (nip),
  CONSTRAINT chk_companies_country_code CHECK (country_code ~ '^[A-Z]{2}$'::text),
  CONSTRAINT chk_companies_plan CHECK (plan = ANY (ARRAY['free'::text, 'pro'::text, 'enterprise'::text])),
  CONSTRAINT chk_companies_registered_address CHECK (registered_address IS NULL OR btrim(registered_address) <> ''::text),
  CONSTRAINT chk_companies_registration_number CHECK (registration_number IS NULL OR btrim(registration_number) <> ''::text),
  CONSTRAINT chk_companies_tax_id CHECK (tax_id IS NULL OR btrim(tax_id) <> ''::text),
  CONSTRAINT chk_companies_verification_method CHECK (verification_method = ANY (ARRAY['manual'::text, 'gus'::text, 'foreign_manual'::text])),
  CONSTRAINT companies_custom_active_pending_offer_limit_check CHECK (custom_active_pending_offer_limit IS NULL OR custom_active_pending_offer_limit >= 0)
);

CREATE UNIQUE INDEX companies_foreign_tax_id_unique
  ON public.companies USING btree (country_code, lower(btrim(tax_id)))
  WHERE (country_code IS DISTINCT FROM 'PL'::text AND tax_id IS NOT NULL);

CREATE UNIQUE INDEX companies_slug_unique_idx
  ON public.companies USING btree (slug)
  WHERE (slug IS NOT NULL);

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  slug text,
  status public.offer_status NOT NULL DEFAULT 'pending'::public.offer_status,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid REFERENCES public.offers(id) ON DELETE SET NULL,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'new'::text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.company_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'draft'::text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.company_projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.company_project_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.company_projects(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.company_project_images ENABLE ROW LEVEL SECURITY;

-- 5. Helper functions & triggers matching exact LIVE/STAGING definitions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$fn$;

CREATE OR REPLACE FUNCTION public.is_trusted_system_context()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO ''
AS $fn$
  WITH ctx AS (
    SELECT
      COALESCE(NULLIF(pg_catalog.current_setting('role', true), ''), 'none') AS cfg_role,
      COALESCE(
        NULLIF(auth.jwt() ->> 'role', ''),
        NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
        ''
      ) AS jwt_role
  )
  SELECT
    CASE
      WHEN cfg_role IN ('anon', 'authenticated') OR jwt_role IN ('anon', 'authenticated') THEN false
      WHEN cfg_role = 'service_role' OR jwt_role = 'service_role' THEN true
      WHEN session_user IN ('postgres', 'supabase_admin')
        AND cfg_role IN ('none', 'postgres', 'supabase_admin')
        AND jwt_role = ''
      THEN true
      ELSE false
    END
  FROM ctx;
$fn$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO ''
AS $fn$
  WITH ctx AS (
    SELECT
      COALESCE(NULLIF(pg_catalog.current_setting('role', true), ''), 'none') AS cfg_role,
      COALESCE(
        NULLIF(auth.jwt() ->> 'role', ''),
        NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
        ''
      ) AS jwt_role
  )
  SELECT
    CASE
      WHEN cfg_role = 'anon' OR jwt_role = 'anon' THEN false
      WHEN public.is_trusted_system_context() THEN true
      WHEN cfg_role = 'authenticated' OR jwt_role = 'authenticated' THEN public.is_admin()
      ELSE false
    END
  FROM ctx;
$fn$;

CREATE OR REPLACE FUNCTION public.prevent_company_self_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $fn$
BEGIN
  IF public.is_app_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false;
    IF NEW.plan IS DISTINCT FROM 'free' THEN NEW.plan := 'free'; END IF;
    NEW.custom_active_pending_offer_limit := NULL;
    NEW.verification_method := 'manual';
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_verified = false AND NEW.is_verified = true THEN
      RAISE EXCEPTION 'Only administrators can verify a company.';
    END IF;
    IF OLD.plan IS DISTINCT FROM NEW.plan THEN
      RAISE EXCEPTION 'COMPANY_PLAN_CHANGE_FORBIDDEN: Only admin can change company plan.';
    END IF;
    IF OLD.custom_active_pending_offer_limit IS DISTINCT FROM NEW.custom_active_pending_offer_limit THEN
      RAISE EXCEPTION 'COMPANY_OFFER_LIMIT_CHANGE_FORBIDDEN: Only admin can change company offer limit.';
    END IF;
    IF OLD.verification_method IS DISTINCT FROM NEW.verification_method THEN
      NEW.verification_method := OLD.verification_method;
    END IF;
    IF OLD.is_verified = true THEN
      IF OLD.name IS DISTINCT FROM NEW.name
         OR OLD.slug IS DISTINCT FROM NEW.slug
         OR OLD.nip IS DISTINCT FROM NEW.nip
         OR OLD.description IS DISTINCT FROM NEW.description
         OR OLD.industry IS DISTINCT FROM NEW.industry
         OR OLD.industries IS DISTINCT FROM NEW.industries
         OR OLD.service_types IS DISTINCT FROM NEW.service_types
         OR OLD.location_voivodeship IS DISTINCT FROM NEW.location_voivodeship
         OR OLD.location_city IS DISTINCT FROM NEW.location_city
         OR OLD.website_url IS DISTINCT FROM NEW.website_url
         OR OLD.country_code IS DISTINCT FROM NEW.country_code
         OR OLD.tax_id IS DISTINCT FROM NEW.tax_id
         OR OLD.registration_number IS DISTINCT FROM NEW.registration_number
         OR OLD.registered_address IS DISTINCT FROM NEW.registered_address
         OR OLD.verification_method IS DISTINCT FROM NEW.verification_method
      THEN
        NEW.is_verified := false;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$fn$;

CREATE TRIGGER prevent_company_self_verification_trigger
  BEFORE INSERT OR UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_company_self_verification();

CREATE TRIGGER set_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Pre-EXPAND RLS policies matching LIVE/STAGING
CREATE POLICY "companies_admin_all" ON public.companies
  AS PERMISSIVE FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "companies_owner_insert" ON public.companies
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "companies_owner_update" ON public.companies
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "companies_owner_delete" ON public.companies
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "companies_public_select" ON public.companies
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "offers_public_select_active" ON public.offers
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING (status = 'active'::public.offer_status);

CREATE POLICY "inquiries_sender_select" ON public.inquiries
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (sender_id = auth.uid());

CREATE POLICY "company_projects_public_select_published" ON public.company_projects
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING (
    status = 'published'::text
    AND EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_projects.company_id AND c.is_verified = true
    )
  );

CREATE POLICY "company_project_images_public_select_published" ON public.company_project_images
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.company_projects cp
      JOIN public.companies c ON c.id = cp.company_id
      WHERE cp.id = company_project_images.project_id
        AND cp.company_id = company_project_images.company_id
        AND cp.status = 'published'::text
        AND c.is_verified = true
    )
  );

-- 7. Pre-EXPAND ACLs matching LIVE/STAGING
REVOKE ALL PRIVILEGES ON TABLE public.companies FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.companies TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.companies TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.offers FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.offers TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.offers TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.inquiries FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.inquiries TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.inquiries TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.company_projects FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.company_projects TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.company_projects TO service_role;

REVOKE ALL PRIVILEGES ON TABLE public.company_project_images FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.company_project_images TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE public.company_project_images TO service_role;

-- 8. 100% Synthetic seed data
INSERT INTO public.profiles (id, email, role) VALUES
  ('11111111-1111-4111-8111-111111111111', 'user-a@synthetic.test', 'user'),
  ('22222222-2222-4222-8222-222222222222', 'user-b@synthetic.test', 'user'),
  ('33333333-3333-4333-8333-333333333333', 'user-c@synthetic.test', 'user'),
  ('44444444-4444-4444-8444-444444444444', 'user-d@synthetic.test', 'user'),
  ('55555555-5555-4555-8555-555555555555', 'user-e@synthetic.test', 'user'),
  ('99999999-9999-4999-8999-999999999999', 'admin@synthetic.test',  'admin');

INSERT INTO public.companies (
  id, user_id, nip, name, description, industry, industries, service_types,
  country_code, location_voivodeship, location_city, location_postal_code,
  location_street, location_full_address, regon, krs, legal_form, business_status,
  primary_pkd, pkd_codes, website_url, is_verified, slug, plan,
  custom_active_pending_offer_limit, verification_method,
  presentation_path, presentation_file_name, presentation_mime_type,
  presentation_size_bytes, presentation_uploaded_at,
  tax_id, registration_number, registered_address
) VALUES
  -- C1: Verified Polish company with valid slug
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    '11111111-1111-4111-8111-111111111111',
    '5260250995',
    'Synthetic Verified CNC PL',
    'Verified Polish manufacturing partner',
    'Obróbka metali',
    ARRAY['Obróbka metali'],
    ARRAY['Frezowanie CNC'],
    'PL', 'Mazowieckie', 'Warszawa', '00-001', 'ul. Testowa 1',
    'ul. Testowa 1, 00-001 Warszawa',
    '012345678', '0000123456', 'Sp. z o.o.', 'AKTYWNY', '25.62.Z',
    '[{"code":"25.62.Z","name":"Obróbka mechaniczna"}]'::jsonb,
    'https://verified-pl.synthetic.test',
    true, 'cnc-verified-pl', 'pro', 15, 'gus',
    'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/presentation/deck.pdf',
    'verified-pl-deck.pdf', 'application/pdf', 123456, now() - interval '1 day',
    NULL, NULL, NULL
  ),
  -- C2: Unverified Polish company WITH active offer (registration & PDF name MUST be masked)
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    '22222222-2222-4222-8222-222222222222',
    '1234563218',
    'Synthetic Unverified Offer PL',
    'Unverified company with active offer',
    'Spawalnictwo',
    ARRAY['Spawalnictwo'],
    ARRAY['Spawanie TIG'],
    'PL', 'Śląskie', 'Katowice', '40-001', 'ul. Prywatna 2',
    'ul. Prywatna 2, 40-001 Katowice',
    '987654321', '0000654321', 'JDG', 'AKTYWNY', '25.11.Z',
    '[{"code":"25.11.Z","name":"Konstrukcje"}]'::jsonb,
    'https://unverified-offer.synthetic.test',
    false, 'unverified-offer-pl', 'free', NULL, 'manual',
    'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2/presentation/secret.pdf',
    'secret-unverified-deck.pdf', 'application/pdf', 654321, now() - interval '1 day',
    NULL, NULL, NULL
  ),
  -- C3: Unverified Polish company WITHOUT active offer (MUST be hidden from public_companies)
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
    '33333333-3333-4333-8333-333333333333',
    '7770001122',
    'Synthetic Draft Hidden PL',
    'Draft company without active offers',
    'Tworzywa',
    ARRAY['Tworzywa'],
    ARRAY['Wtrysk'],
    'PL', 'Małopolskie', 'Kraków', '30-001', 'ul. Ukryta 3',
    'ul. Ukryta 3, 30-001 Kraków',
    '111222333', NULL, 'JDG', 'AKTYWNY', '22.29.Z',
    '[]'::jsonb,
    NULL,
    false, 'draft-hidden-pl', 'free', NULL, 'manual',
    NULL, 'hidden-deck.pdf', NULL, NULL, NULL,
    NULL, NULL, NULL
  ),
  -- C4: Verified Polish company with blank slug and NO active offer (MUST be hidden)
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
    '44444444-4444-4444-8444-444444444444',
    '8880001122',
    'Synthetic Blank Slug PL',
    'Verified but empty slug',
    'Obróbka metali',
    ARRAY['Obróbka metali'],
    ARRAY['Toczenie'],
    'PL', 'Pomorskie', 'Gdańsk', '80-001', 'ul. Pusta 4',
    'ul. Pusta 4, 80-001 Gdańsk',
    '444555666', NULL, 'JDG', 'AKTYWNY', '25.62.Z',
    '[]'::jsonb,
    NULL,
    true, '   ', 'free', NULL, 'manual',
    NULL, 'blank-slug-deck.pdf', NULL, NULL, NULL,
    NULL, NULL, NULL
  ),
  -- C5: Verified foreign company (DE) — tax_id/registration_number/registered_address NOT public
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5',
    '55555555-5555-4555-8555-555555555555',
    NULL,
    'Synthetic Verified GmbH DE',
    'Verified German industrial supplier',
    'Automation',
    ARRAY['Automation'],
    ARRAY['Assembly'],
    'DE', 'Bayern', 'Munich', NULL, NULL, NULL,
    NULL, NULL, NULL, NULL, NULL, '[]'::jsonb,
    'https://verified-de.synthetic.test',
    true, 'verified-gmbh-de', 'enterprise', 50, 'foreign_manual',
    'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5/presentation/de.pdf',
    'verified-de-deck.pdf', 'application/pdf', 98765, now() - interval '1 day',
    'DE123456789', 'HRB 99999', 'Industriestr. 10, Munich'
  );

INSERT INTO public.offers (id, company_id, title, slug, status) VALUES
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Active Offer Verified PL', 'active-offer-verified-pl', 'active'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'Active Offer Unverified PL', 'active-offer-unverified-pl', 'active'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'Pending Offer Draft PL', 'pending-offer-draft-pl', 'pending');

-- Sent RFQ inquiries: User B sent inquiries to C1 (verified) and C3 (unverified, no active offer)
INSERT INTO public.inquiries (id, offer_id, company_id, sender_id, status) VALUES
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '22222222-2222-4222-8222-222222222222', 'new'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', NULL, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', '22222222-2222-4222-8222-222222222222', 'new');

-- Company projects & images for C1 (verified) and C2 (unverified)
INSERT INTO public.company_projects (id, company_id, created_by, title, slug, status) VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Published Project Verified', 'pub-verified', 'published'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Draft Project Verified', 'draft-verified', 'draft'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '22222222-2222-4222-8222-222222222222', 'Published Project Unverified', 'pub-unverified', 'published');

INSERT INTO public.company_project_images (id, project_id, company_id, storage_path, display_order) VALUES
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/projects/dddddddd-dddd-4ddd-8ddd-ddddddddddd1/1.jpg', 0),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'companies/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2/projects/dddddddd-dddd-4ddd-8ddd-ddddddddddd3/1.jpg', 0);
