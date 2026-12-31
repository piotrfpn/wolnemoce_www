-- =============================================================================
-- WolneMoce — SEC.1RG.0B.2B: Company Data Protection (EXPAND Phase)
-- =============================================================================
-- Scope (STRICTLY EXPAND — 100% backward-compatible with current production):
--   1. Create public.public_companies view with explicit 21-column allowlist,
--      explicit WITH (security_barrier = true, security_invoker = false),
--      owned by postgres, exposing:
--        - 13 core public/offer columns for verified profiles (with non-empty
--          slug) OR companies with at least one active offer;
--        - 7 Polish registration columns (nip, regon, krs, legal_form,
--          business_status, primary_pkd, location_full_address) conditionally
--          masked via CASE WHEN strictly to verified PL profiles with non-empty
--          slug;
--        - presentation_file_name conditionally masked via CASE WHEN strictly
--          to verified profiles with non-empty slug.
--      Private/non-public columns (user_id, plan, custom_active_pending_offer_limit,
--      verification_method, presentation_path/mime/size/uploaded_at, updated_at,
--      pkd_codes, location_postal_code, location_street, tax_id,
--      registration_number, registered_address) are excluded from the view.
--      Revoke all DEFAULT PRIVILEGES (incl. Dxtm for anon, authenticated,
--      service_role) and grant SELECT strictly to anon, authenticated, service_role.
--   2. Create SECURITY DEFINER helper public.is_company_verified(uuid) for
--      decoupling downstream RLS policies from direct SELECT on public.companies.
--   3. Create SECURITY DEFINER RPC public.check_company_tax_identifier_status(...)
--      for authenticated NIP / foreign tax_id duplicate validation without
--      exposing other companies' user_id, id, name, or registration data,
--      validating ownership of p_exclude_company_id when supplied.
--   4. Create SECURITY DEFINER RPC public.get_my_sent_inquiry_companies(uuid[])
--      for minimal contextual RFQ sent-history lookup (id, name, verified slug)
--      scoped strictly to inquiries where sender_id = auth.uid().
--   5. Migrate public.company_projects_public_select_published and
--      public.company_project_images_public_select_published to use
--      public.is_company_verified(...) instead of direct SELECT on companies.
--
-- Intentionally NOT changed in this EXPAND migration:
--   - public.companies RLS policies (companies_public_select stays active until
--     CONTRACT after application migration is verified in production)
--   - public.companies ACLs and prevent_company_self_verification_trigger
--   - storage.objects policies (owned by supabase_storage_admin; tracked as
--     mandatory CONTRACT blocker via sanctioned Supabase Storage policy flow)
--   - Unrelated RPCs or other tables
--
-- Transaction & Timeout Contract:
--   - Execute inside an explicit transaction (Supabase CLI migration runner or
--     operator BEGIN ... COMMIT). No BEGIN/COMMIT embedded here.
--   - SET LOCAL lock_timeout = '5s' and SET LOCAL statement_timeout = '30s'
--     precede the DO block and are verified fail-closed by Guard 0.
-- =============================================================================

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $wm_sec1rg0b2_expand$
DECLARE
  v_expected_view_cols constant text[] := ARRAY[
    'id',
    'slug',
    'name',
    'description',
    'industry',
    'industries',
    'service_types',
    'country_code',
    'location_voivodeship',
    'location_city',
    'website_url',
    'is_verified',
    'created_at',
    'nip',
    'regon',
    'krs',
    'legal_form',
    'business_status',
    'primary_pkd',
    'location_full_address',
    'presentation_file_name'
  ];
  v_actual_view_cols text[];
  v_before_companies_policies jsonb;
  v_after_companies_policies jsonb;
  v_before_companies_acl jsonb;
  v_after_companies_acl jsonb;
  v_before_trigger_def text;
  v_after_trigger_def text;
  v_role text;
  v_priv text;
  v_fn_sig text;
  v_allowed_fn_grantees text[];
  v_view_exists_cnt integer;
  v_icv_cnt integer;
  v_dup_cnt integer;
  v_rfq_cnt integer;
  v_actual_viewdef text;
  v_expected_viewdef text;
  v_view_deps text[];
  v_fn_src_lf text;
  v_fn_lang text;
  v_fn_result text;
  v_expected_fn_src_lf text;
  v_expected_fn_lang text;
  v_expected_fn_result text;
  v_expected_icv_src constant text := $exp_icv$
    SELECT EXISTS (
      SELECT 1
      FROM public.companies c
      WHERE c.id = p_company_id
        AND c.is_verified = true
    );
  $exp_icv$;
  v_expected_dup_src constant text := $exp_dup$
  DECLARE
    v_uid           uuid := auth.uid();
    v_country       text := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_country_code, '')));
    v_nip           text;
    v_tax_id        text;
    v_match_id      uuid;
    v_match_user_id uuid;
  BEGIN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
    END IF;

    IF v_country !~ '^[A-Z]{2}$' THEN
      RAISE EXCEPTION 'INVALID_COUNTRY_CODE' USING ERRCODE = '22023';
    END IF;

    IF p_exclude_company_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.companies own_c
        WHERE own_c.id = p_exclude_company_id
          AND own_c.user_id = v_uid
      ) THEN
        RAISE EXCEPTION 'FORBIDDEN_EXCLUDE_COMPANY_ID' USING ERRCODE = '42501';
      END IF;
    END IF;

    IF v_country = 'PL' THEN
      v_nip := NULLIF(
        pg_catalog.regexp_replace(pg_catalog.btrim(COALESCE(p_nip, '')), '[^0-9]', '', 'g'),
        ''
      );
      IF v_nip IS NULL THEN
        RETURN 'available';
      END IF;

      SELECT c.id, c.user_id
      INTO v_match_id, v_match_user_id
      FROM public.companies c
      WHERE c.nip = v_nip
      ORDER BY (c.user_id IS DISTINCT FROM v_uid) DESC, c.id
      LIMIT 1;
    ELSE
      v_tax_id := NULLIF(
        pg_catalog.lower(pg_catalog.btrim(COALESCE(p_tax_id, ''))),
        ''
      );
      IF v_tax_id IS NULL THEN
        RETURN 'available';
      END IF;

      SELECT c.id, c.user_id
      INTO v_match_id, v_match_user_id
      FROM public.companies c
      WHERE c.country_code = v_country
        AND c.tax_id IS NOT NULL
        AND pg_catalog.lower(pg_catalog.btrim(c.tax_id)) = v_tax_id
      ORDER BY (c.user_id IS DISTINCT FROM v_uid) DESC, c.id
      LIMIT 1;
    END IF;

    IF v_match_id IS NULL THEN
      RETURN 'available';
    ELSIF v_match_user_id IS DISTINCT FROM v_uid THEN
      RETURN 'registered_by_other';
    ELSIF p_exclude_company_id IS NULL OR v_match_id IS DISTINCT FROM p_exclude_company_id THEN
      RETURN 'registered_by_self_other_record';
    ELSE
      RETURN 'available';
    END IF;
  END;
  $exp_dup$;
  v_expected_rfq_src constant text := $exp_rfq$
  DECLARE
    v_uid uuid := auth.uid();
  BEGIN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
      c.id,
      c.name,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
        THEN c.slug
        ELSE NULL::text
      END AS slug
    FROM public.companies c
    WHERE EXISTS (
      SELECT 1
      FROM public.inquiries i
      WHERE i.company_id = c.id
        AND i.sender_id = v_uid
    )
    AND (p_company_ids IS NULL OR c.id = ANY (p_company_ids))
    ORDER BY c.id;
  END;
  $exp_rfq$;
BEGIN
  -- ---------------------------------------------------------------------------
  -- Guard 0: verify required timeout settings are active inside a transaction
  -- ---------------------------------------------------------------------------
  IF (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'lock_timeout') <> '5000'
     OR (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'statement_timeout') <> '30000'
  THEN
    RAISE EXCEPTION
      'SEC1RG0B2_GUARD_FAIL: Active lock_timeout=5s (5000ms) and statement_timeout=30s (30000ms) must be set inside an explicit transaction (got lock_timeout=%ms, statement_timeout=%ms).',
      (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'lock_timeout'),
      (SELECT setting FROM pg_catalog.pg_settings WHERE name = 'statement_timeout');
  END IF;

  -- ---------------------------------------------------------------------------
  -- Guard 1: verify migration role, required base tables, enums, columns,
  --          unique indexes, existing trigger, and pre-change baseline
  -- ---------------------------------------------------------------------------
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Unexpected migration role: %', current_user;
  END IF;

  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = ANY (ARRAY[
        'companies',
        'offers',
        'inquiries',
        'company_projects',
        'company_project_images'
      ])
      AND c.relkind = 'r'
      AND c.relowner = 'postgres'::regrole
      AND c.relrowsecurity = true
  ) <> 5 THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Required public tables missing, wrong owner, or RLS disabled.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_enum e
    JOIN pg_catalog.pg_type t ON t.oid = e.enumtypid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'offer_status'
      AND e.enumlabel = 'active'
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Enum public.offer_status missing label active.';
  END IF;

  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.companies'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attname = ANY (v_expected_view_cols || ARRAY['user_id', 'tax_id'])
  ) <> 23 THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Missing one or more required columns on public.companies.';
  END IF;

  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'companies'
      AND indexname = ANY (ARRAY['companies_nip_key', 'companies_foreign_tax_id_unique'])
  ) <> 2 THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Expected unique indexes companies_nip_key / companies_foreign_tax_id_unique missing on public.companies.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'companies'
      AND policyname = 'companies_public_select'
      AND cmd = 'SELECT'
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'companies'
      AND policyname = 'companies_admin_all'
      AND cmd = 'ALL'
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Expected baseline RLS policies on public.companies missing.';
  END IF;

  SELECT pg_catalog.pg_get_triggerdef(t.oid)
  INTO v_before_trigger_def
  FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.companies'::regclass
    AND t.tgname = 'prevent_company_self_verification_trigger'
    AND NOT t.tgisinternal
    AND t.tgenabled <> 'D';

  IF v_before_trigger_def IS NULL THEN
    RAISE EXCEPTION 'SEC1RG0B2_GUARD_FAIL: Active prevent_company_self_verification_trigger missing on public.companies.';
  END IF;

  -- Snapshot public.companies policies and ACLs to prove EXPAND does not alter them
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'policyname', policyname,
        'permissive', permissive,
        'roles', roles,
        'cmd', cmd,
        'qual', qual,
        'with_check', with_check
      )
      ORDER BY policyname
    ),
    '[]'::jsonb
  )
  INTO v_before_companies_policies
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public' AND tablename = 'companies';

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'grantor', a.grantor::regrole::text,
        'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
        'privilege_type', a.privilege_type,
        'is_grantable', a.is_grantable
      )
      ORDER BY a.grantor::regrole::text,
               CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
               a.privilege_type, a.is_grantable
    ),
    '[]'::jsonb
  )
  INTO v_before_companies_acl
  FROM pg_catalog.pg_class c
  CROSS JOIN LATERAL pg_catalog.aclexplode(
    COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
  ) AS a
  WHERE c.oid = 'public.companies'::regclass;

  -- ---------------------------------------------------------------------------
  -- Guard 2: protect against overwriting unexpected / partial / foreign objects
  --   Allowed states ONLY:
  --     A) None of the 4 EXPAND objects exist (first execution).
  --     B) All 4 objects exist with exact SEC.1RG.0B.2B ownership, options,
  --        signatures (no unexpected overloads), columns, and comment markers
  --        (controlled idempotent re-run).
  -- ---------------------------------------------------------------------------
  SELECT pg_catalog.count(*)
  INTO v_view_exists_cnt
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'public_companies';

  SELECT pg_catalog.count(*)
  INTO v_icv_cnt
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'is_company_verified';

  SELECT pg_catalog.count(*)
  INTO v_dup_cnt
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'check_company_tax_identifier_status';

  SELECT pg_catalog.count(*)
  INTO v_rfq_cnt
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'get_my_sent_inquiry_companies';

  IF (v_view_exists_cnt + v_icv_cnt + v_dup_cnt + v_rfq_cnt) > 0 THEN
    IF NOT (v_view_exists_cnt = 1 AND v_icv_cnt = 1 AND v_dup_cnt = 1 AND v_rfq_cnt = 1) THEN
      RAISE EXCEPTION
        'SEC1RG0B2_GUARD_FAIL: Partial EXPAND state or unexpected function overload detected (view=%, is_company_verified=%, check_company_tax_identifier_status=%, get_my_sent_inquiry_companies=%).',
        v_view_exists_cnt, v_icv_cnt, v_dup_cnt, v_rfq_cnt;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = 'public_companies'
        AND c.relkind = 'v'
        AND c.relowner = 'postgres'::regrole
        AND c.reloptions @> ARRAY['security_barrier=true', 'security_invoker=false']::text[]
        AND pg_catalog.obj_description(c.oid, 'pg_class') LIKE 'SEC.1RG.0B.2B %'
    ) THEN
      RAISE EXCEPTION
        'SEC1RG0B2_GUARD_FAIL: Existing public.public_companies does not match expected SEC.1RG.0B.2B owner, relkind, options, or definition marker.';
    END IF;

    SELECT pg_catalog.array_agg(a.attname::text ORDER BY a.attnum)
    INTO v_actual_view_cols
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.public_companies'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF v_actual_view_cols IS DISTINCT FROM v_expected_view_cols THEN
      RAISE EXCEPTION
        'SEC1RG0B2_GUARD_FAIL: Existing public.public_companies has unexpected columns: %',
        v_actual_view_cols;
    END IF;

    -- Verify real view definition by comparing pg_get_viewdef against an independent
    -- ephemeral temp reference view built from the exact approved SQL (case-sensitive,
    -- zero fragile regexes, catches any literal/predicate/masking tampering even with
    -- preserved SEC.1RG.0B.2B comment, owner, options, and column names).
    SELECT pg_catalog.array_agg(DISTINCT (dn.nspname || '.' || dc.relname) ORDER BY (dn.nspname || '.' || dc.relname))
    INTO v_view_deps
    FROM pg_catalog.pg_rewrite rw
    JOIN pg_catalog.pg_depend dep
      ON dep.objid = rw.oid
     AND dep.deptype = 'n'
     AND dep.refclassid = 'pg_catalog.pg_class'::regclass
    JOIN pg_catalog.pg_class dc ON dc.oid = dep.refobjid AND dc.relkind IN ('r', 'p', 'v', 'm', 'f')
    JOIN pg_catalog.pg_namespace dn ON dn.oid = dc.relnamespace
    WHERE rw.ev_class = 'public.public_companies'::regclass
      AND dc.oid <> 'public.public_companies'::regclass;

    IF v_view_deps IS DISTINCT FROM ARRAY['public.companies', 'public.offers']::text[] THEN
      RAISE EXCEPTION
        'SEC1RG0B2_GUARD_FAIL: Existing public.public_companies has unexpected table dependencies: %',
        v_view_deps;
    END IF;

    CREATE OR REPLACE TEMP VIEW _sec1rg0b2_expected_public_companies
    WITH (security_barrier = true, security_invoker = false) AS
    SELECT
      c.id,
      c.slug,
      c.name,
      c.description,
      c.industry,
      c.industries,
      c.service_types,
      c.country_code,
      c.location_voivodeship,
      c.location_city,
      c.website_url,
      c.is_verified,
      c.created_at,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.nip
        ELSE NULL::text
      END AS nip,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.regon
        ELSE NULL::text
      END AS regon,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.krs
        ELSE NULL::text
      END AS krs,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.legal_form
        ELSE NULL::text
      END AS legal_form,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.business_status
        ELSE NULL::text
      END AS business_status,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.primary_pkd
        ELSE NULL::text
      END AS primary_pkd,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
         AND c.country_code = 'PL'::text
        THEN c.location_full_address
        ELSE NULL::text
      END AS location_full_address,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
        THEN c.presentation_file_name
        ELSE NULL::text
      END AS presentation_file_name
    FROM public.companies c
    WHERE (
      c.is_verified = true
      AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.offers o
      WHERE o.company_id = c.id
        AND o.status = 'active'::public.offer_status
    );

    SELECT pg_catalog.pg_get_viewdef('public.public_companies'::regclass, false)
    INTO v_actual_viewdef;

    SELECT pg_catalog.pg_get_viewdef('pg_temp._sec1rg0b2_expected_public_companies'::regclass, false)
    INTO v_expected_viewdef;

    DROP VIEW pg_temp._sec1rg0b2_expected_public_companies;

    IF v_actual_viewdef IS NULL OR v_actual_viewdef IS DISTINCT FROM v_expected_viewdef THEN
      RAISE EXCEPTION
        'SEC1RG0B2_GUARD_FAIL: Existing public.public_companies definition (pg_get_viewdef) does not match canonical SEC.1RG.0B.2B projection/masking SQL.';
    END IF;

    -- Verify real function definitions via exact case-sensitive prosrc comparison
    -- (no lower(), no whitespace collapsing inside literals; only CRLF->LF normalization)
    -- with separate diagnostics for language, return type, and prosrc body.
    FOREACH v_fn_sig IN ARRAY ARRAY[
      'public.is_company_verified(uuid)',
      'public.check_company_tax_identifier_status(text,text,text,uuid)',
      'public.get_my_sent_inquiry_companies(uuid[])'
    ]
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc p
        WHERE p.oid = pg_catalog.to_regprocedure(v_fn_sig)
          AND p.proowner = 'postgres'::regrole
          AND p.prosecdef = true
          AND p.provolatile = 's'
          AND pg_catalog.array_to_string(p.proconfig, ',') ~ '(^|,)search_path=(""|)$'
          AND pg_catalog.obj_description(p.oid, 'pg_proc') LIKE 'SEC.1RG.0B.2B %'
      ) THEN
        RAISE EXCEPTION
          'SEC1RG0B2_GUARD_FAIL: Existing function % does not match expected SEC.1RG.0B.2B owner, signature, volatility, SECURITY DEFINER, search_path, or definition marker.',
          v_fn_sig;
      END IF;

      SELECT
        pg_catalog.replace(p.prosrc, E'\r\n', E'\n'),
        l.lanname::text,
        pg_catalog.pg_get_function_result(p.oid)
      INTO v_fn_src_lf, v_fn_lang, v_fn_result
      FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_language l ON l.oid = p.prolang
      WHERE p.oid = pg_catalog.to_regprocedure(v_fn_sig);

      IF v_fn_sig = 'public.is_company_verified(uuid)' THEN
        v_expected_fn_src_lf := pg_catalog.replace(v_expected_icv_src, E'\r\n', E'\n');
        v_expected_fn_lang   := 'sql';
        v_expected_fn_result := 'boolean';
      ELSIF v_fn_sig = 'public.check_company_tax_identifier_status(text,text,text,uuid)' THEN
        v_expected_fn_src_lf := pg_catalog.replace(v_expected_dup_src, E'\r\n', E'\n');
        v_expected_fn_lang   := 'plpgsql';
        v_expected_fn_result := 'text';
      ELSE
        v_expected_fn_src_lf := pg_catalog.replace(v_expected_rfq_src, E'\r\n', E'\n');
        v_expected_fn_lang   := 'plpgsql';
        v_expected_fn_result := 'TABLE(id uuid, name text, slug text)';
      END IF;

      IF v_fn_lang IS DISTINCT FROM v_expected_fn_lang THEN
        RAISE EXCEPTION
          'SEC1RG0B2_GUARD_FAIL: Existing function % language mismatch (expected=%, actual=%).',
          v_fn_sig, v_expected_fn_lang, v_fn_lang;
      END IF;

      IF v_fn_result IS DISTINCT FROM v_expected_fn_result THEN
        RAISE EXCEPTION
          'SEC1RG0B2_GUARD_FAIL: Existing function % return type mismatch (expected=%, actual=%).',
          v_fn_sig, v_expected_fn_result, v_fn_result;
      END IF;

      IF v_fn_src_lf IS DISTINCT FROM v_expected_fn_src_lf THEN
        RAISE EXCEPTION
          'SEC1RG0B2_GUARD_FAIL: Existing function % prosrc body mismatch (expected_len=%, actual_len=%).',
          v_fn_sig, pg_catalog.length(v_expected_fn_src_lf), pg_catalog.length(v_fn_src_lf);
      END IF;
    END LOOP;
  END IF;

  -- ---------------------------------------------------------------------------
  -- Step 1: Public company projection view (explicit allowlist + CASE masking)
  --   Deliberate definer-rights view (security_invoker = false, owned by postgres)
  --   with security_barrier = true so anon/authenticated can read ONLY allowlisted
  --   public projections once CONTRACT restricts public.companies to owner/admin.
  -- ---------------------------------------------------------------------------
  CREATE OR REPLACE VIEW public.public_companies
  WITH (security_barrier = true, security_invoker = false) AS
  SELECT
    -- Core public & active-offer columns
    c.id,
    c.slug,
    c.name,
    c.description,
    c.industry,
    c.industries,
    c.service_types,
    c.country_code,
    c.location_voivodeship,
    c.location_city,
    c.website_url,
    c.is_verified,
    c.created_at,
    -- Polish registration columns: strictly verified PL profiles with non-empty slug
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.nip
      ELSE NULL::text
    END AS nip,
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.regon
      ELSE NULL::text
    END AS regon,
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.krs
      ELSE NULL::text
    END AS krs,
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.legal_form
      ELSE NULL::text
    END AS legal_form,
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.business_status
      ELSE NULL::text
    END AS business_status,
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.primary_pkd
      ELSE NULL::text
    END AS primary_pkd,
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
       AND c.country_code = 'PL'::text
      THEN c.location_full_address
      ELSE NULL::text
    END AS location_full_address,
    -- Presentation file name: strictly verified public profiles with non-empty slug
    CASE
      WHEN c.is_verified = true
       AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
      THEN c.presentation_file_name
      ELSE NULL::text
    END AS presentation_file_name
  FROM public.companies c
  WHERE (
    c.is_verified = true
    AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
  )
  OR EXISTS (
    SELECT 1
    FROM public.offers o
    WHERE o.company_id = c.id
      AND o.status = 'active'::public.offer_status
  );

  ALTER VIEW public.public_companies OWNER TO postgres;

  COMMENT ON VIEW public.public_companies IS
    'SEC.1RG.0B.2B controlled public projection of public.companies (security_barrier=true, security_invoker=false). Exposes only allowlisted public columns; masks PL registration details and presentation_file_name for unverified companies or blank slugs.';

  -- Explicitly strip all DEFAULT PRIVILEGES (incl. Dxtm for anon/authenticated/service_role)
  REVOKE ALL PRIVILEGES ON TABLE public.public_companies
    FROM PUBLIC, anon, authenticated, service_role;

  GRANT SELECT ON TABLE public.public_companies
    TO anon, authenticated, service_role;

  -- ---------------------------------------------------------------------------
  -- Step 2: SECURITY DEFINER verification helper for downstream RLS policies
  -- ---------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.is_company_verified(p_company_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $fn_icv$
    SELECT EXISTS (
      SELECT 1
      FROM public.companies c
      WHERE c.id = p_company_id
        AND c.is_verified = true
    );
  $fn_icv$;

  ALTER FUNCTION public.is_company_verified(uuid) OWNER TO postgres;

  COMMENT ON FUNCTION public.is_company_verified(uuid) IS
    'SEC.1RG.0B.2B minimal SECURITY DEFINER helper returning only whether a company is verified, decoupling downstream public RLS policies from direct SELECT on public.companies.';

  REVOKE ALL ON FUNCTION public.is_company_verified(uuid)
    FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION public.is_company_verified(uuid)
    TO anon, authenticated, service_role;

  -- ---------------------------------------------------------------------------
  -- Step 3: Minimal SECURITY DEFINER RPC for NIP / foreign tax_id duplicate check
  --   - Requires authenticated caller (auth.uid() IS NOT NULL)
  --   - Validates ownership of p_exclude_company_id when provided
  --   - Returns ONLY minimal status ('available' | 'registered_by_other' |
  --     'registered_by_self_other_record'); zero leakage of other company data
  --   - Matches companies_nip_key & companies_foreign_tax_id_unique normalization
  -- ---------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.check_company_tax_identifier_status(
    p_country_code text,
    p_nip text DEFAULT NULL,
    p_tax_id text DEFAULT NULL,
    p_exclude_company_id uuid DEFAULT NULL
  )
  RETURNS text
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $fn_dup$
  DECLARE
    v_uid           uuid := auth.uid();
    v_country       text := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_country_code, '')));
    v_nip           text;
    v_tax_id        text;
    v_match_id      uuid;
    v_match_user_id uuid;
  BEGIN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
    END IF;

    IF v_country !~ '^[A-Z]{2}$' THEN
      RAISE EXCEPTION 'INVALID_COUNTRY_CODE' USING ERRCODE = '22023';
    END IF;

    IF p_exclude_company_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.companies own_c
        WHERE own_c.id = p_exclude_company_id
          AND own_c.user_id = v_uid
      ) THEN
        RAISE EXCEPTION 'FORBIDDEN_EXCLUDE_COMPANY_ID' USING ERRCODE = '42501';
      END IF;
    END IF;

    IF v_country = 'PL' THEN
      v_nip := NULLIF(
        pg_catalog.regexp_replace(pg_catalog.btrim(COALESCE(p_nip, '')), '[^0-9]', '', 'g'),
        ''
      );
      IF v_nip IS NULL THEN
        RETURN 'available';
      END IF;

      SELECT c.id, c.user_id
      INTO v_match_id, v_match_user_id
      FROM public.companies c
      WHERE c.nip = v_nip
      ORDER BY (c.user_id IS DISTINCT FROM v_uid) DESC, c.id
      LIMIT 1;
    ELSE
      v_tax_id := NULLIF(
        pg_catalog.lower(pg_catalog.btrim(COALESCE(p_tax_id, ''))),
        ''
      );
      IF v_tax_id IS NULL THEN
        RETURN 'available';
      END IF;

      SELECT c.id, c.user_id
      INTO v_match_id, v_match_user_id
      FROM public.companies c
      WHERE c.country_code = v_country
        AND c.tax_id IS NOT NULL
        AND pg_catalog.lower(pg_catalog.btrim(c.tax_id)) = v_tax_id
      ORDER BY (c.user_id IS DISTINCT FROM v_uid) DESC, c.id
      LIMIT 1;
    END IF;

    IF v_match_id IS NULL THEN
      RETURN 'available';
    ELSIF v_match_user_id IS DISTINCT FROM v_uid THEN
      RETURN 'registered_by_other';
    ELSIF p_exclude_company_id IS NULL OR v_match_id IS DISTINCT FROM p_exclude_company_id THEN
      RETURN 'registered_by_self_other_record';
    ELSE
      RETURN 'available';
    END IF;
  END;
  $fn_dup$;

  ALTER FUNCTION public.check_company_tax_identifier_status(text, text, text, uuid) OWNER TO postgres;

  COMMENT ON FUNCTION public.check_company_tax_identifier_status(text, text, text, uuid) IS
    'SEC.1RG.0B.2B minimal duplicate check for NIP (PL) and foreign tax_id (non-PL). Requires auth.uid(), validates ownership of p_exclude_company_id, and returns only status text without disclosing other company records.';

  REVOKE ALL ON FUNCTION public.check_company_tax_identifier_status(text, text, text, uuid)
    FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION public.check_company_tax_identifier_status(text, text, text, uuid)
    TO authenticated, service_role;

  -- ---------------------------------------------------------------------------
  -- Step 4: Minimal contextual RPC for buyer's own sent RFQ history
  --   Returns ONLY (id, name, slug [NULL unless verified with non-empty slug])
  --   strictly for companies to which auth.uid() has sent an inquiry.
  -- ---------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.get_my_sent_inquiry_companies(
    p_company_ids uuid[] DEFAULT NULL
  )
  RETURNS TABLE (
    id uuid,
    name text,
    slug text
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $fn_rfq$
  DECLARE
    v_uid uuid := auth.uid();
  BEGIN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
      c.id,
      c.name,
      CASE
        WHEN c.is_verified = true
         AND NULLIF(pg_catalog.btrim(c.slug), '') IS NOT NULL
        THEN c.slug
        ELSE NULL::text
      END AS slug
    FROM public.companies c
    WHERE EXISTS (
      SELECT 1
      FROM public.inquiries i
      WHERE i.company_id = c.id
        AND i.sender_id = v_uid
    )
    AND (p_company_ids IS NULL OR c.id = ANY (p_company_ids))
    ORDER BY c.id;
  END;
  $fn_rfq$;

  ALTER FUNCTION public.get_my_sent_inquiry_companies(uuid[]) OWNER TO postgres;

  COMMENT ON FUNCTION public.get_my_sent_inquiry_companies(uuid[]) IS
    'SEC.1RG.0B.2B minimal contextual RPC returning recipient company (id, name, verified slug) strictly for inquiries sent by auth.uid().';

  REVOKE ALL ON FUNCTION public.get_my_sent_inquiry_companies(uuid[])
    FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION public.get_my_sent_inquiry_companies(uuid[])
    TO authenticated, service_role;

  -- ---------------------------------------------------------------------------
  -- Step 5: Decouple public.company_projects & public.company_project_images
  --         public SELECT RLS policies from direct SELECT on public.companies
  -- ---------------------------------------------------------------------------
  DROP POLICY IF EXISTS "company_projects_public_select_published" ON public.company_projects;
  CREATE POLICY "company_projects_public_select_published"
    ON public.company_projects
    AS PERMISSIVE
    FOR SELECT
    TO anon, authenticated
    USING (
      status = 'published'::text
      AND public.is_company_verified(company_id)
    );

  DROP POLICY IF EXISTS "company_project_images_public_select_published" ON public.company_project_images;
  CREATE POLICY "company_project_images_public_select_published"
    ON public.company_project_images
    AS PERMISSIVE
    FOR SELECT
    TO anon, authenticated
    USING (
      EXISTS (
        SELECT 1
        FROM public.company_projects cp
        WHERE cp.id = company_project_images.project_id
          AND cp.company_id = company_project_images.company_id
          AND cp.status = 'published'::text
          AND public.is_company_verified(cp.company_id)
      )
    );

  -- ---------------------------------------------------------------------------
  -- Step 6: Atomic post-change verification (fail-closed)
  -- ---------------------------------------------------------------------------
  -- 6a. View identity, owner, security options, and exact column allowlist
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'public_companies'
      AND c.relkind = 'v'
      AND c.relowner = 'postgres'::regrole
      AND c.reloptions @> ARRAY['security_barrier=true', 'security_invoker=false']::text[]
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: public.public_companies missing, wrong owner, or missing security_barrier/security_invoker options.';
  END IF;

  SELECT pg_catalog.array_agg(a.attname::text ORDER BY a.attnum)
  INTO v_actual_view_cols
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.public_companies'::regclass
    AND a.attnum > 0
    AND NOT a.attisdropped;

  IF v_actual_view_cols IS DISTINCT FROM v_expected_view_cols THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: public.public_companies column list mismatch. Expected=%, Actual=%',
      v_expected_view_cols, v_actual_view_cols;
  END IF;

  -- 6b. Strict view ACLs (table-level & column-level: grantees, grantors,
  --     grant options, no PUBLIC, ONLY SELECT for anon/authenticated/service_role)
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    WHERE c.oid = 'public.public_companies'::regclass
      AND c.relacl IS NULL
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: public.public_companies has NULL relacl (missing explicit ACL).';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) AS a
    WHERE c.oid = 'public.public_companies'::regclass
      AND (
        a.grantee = 0
        OR a.grantor::regrole::text <> 'postgres'
        OR a.grantee::regrole::text NOT IN ('postgres', 'anon', 'authenticated', 'service_role')
        OR (
          a.grantee::regrole::text IN ('anon', 'authenticated', 'service_role')
          AND (a.privilege_type <> 'SELECT' OR a.is_grantable = true)
        )
      )
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Unexpected table-level ACL entry (grantee, grantor, privilege, or grant option) on public.public_companies.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute att
    WHERE att.attrelid = 'public.public_companies'::regclass
      AND att.attnum > 0
      AND NOT att.attisdropped
      AND att.attacl IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Unexpected column-level ACL detected on public.public_companies.';
  END IF;

  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role']
  LOOP
    IF NOT pg_catalog.has_table_privilege(v_role, 'public.public_companies', 'SELECT') THEN
      RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Role % missing SELECT on public.public_companies.', v_role;
    END IF;
    FOREACH v_priv IN ARRAY ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN']
    LOOP
      IF pg_catalog.has_table_privilege(v_role, 'public.public_companies', v_priv) THEN
        RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Role % retains excessive % privilege on public.public_companies.', v_role, v_priv;
      END IF;
    END LOOP;
  END LOOP;

  -- 6c. SECURITY DEFINER functions: owner, search_path='', and strict EXECUTE ACLs
  --     (raw proacl grantees, grantors, grant options + effective has_function_privilege)
  FOREACH v_fn_sig IN ARRAY ARRAY[
    'public.is_company_verified(uuid)',
    'public.check_company_tax_identifier_status(text,text,text,uuid)',
    'public.get_my_sent_inquiry_companies(uuid[])'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_proc p
      WHERE p.oid = pg_catalog.to_regprocedure(v_fn_sig)
        AND p.proowner = 'postgres'::regrole
        AND p.prosecdef = true
        AND p.proacl IS NOT NULL
        AND pg_catalog.array_to_string(p.proconfig, ',') ~ '(^|,)search_path=(""|)$'
    ) THEN
      RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Function % missing, wrong owner, NULL proacl, not SECURITY DEFINER, or unsafe search_path.', v_fn_sig;
    END IF;

    IF v_fn_sig = 'public.is_company_verified(uuid)' THEN
      v_allowed_fn_grantees := ARRAY['postgres', 'anon', 'authenticated', 'service_role'];
    ELSE
      v_allowed_fn_grantees := ARRAY['postgres', 'authenticated', 'service_role'];
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_catalog.pg_proc p
      CROSS JOIN LATERAL pg_catalog.aclexplode(p.proacl) AS a
      WHERE p.oid = pg_catalog.to_regprocedure(v_fn_sig)
        AND (
          a.grantee = 0
          OR a.grantor::regrole::text <> 'postgres'
          OR a.grantee::regrole::text <> ALL (v_allowed_fn_grantees)
          OR a.privilege_type <> 'EXECUTE'
          OR (a.grantee::regrole::text <> 'postgres' AND a.is_grantable = true)
        )
    ) THEN
      RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Unexpected EXECUTE ACL entry (grantee, grantor, or grant option) on %.', v_fn_sig;
    END IF;

    IF pg_catalog.has_function_privilege('public', v_fn_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: PUBLIC retains EXECUTE on %.', v_fn_sig;
    END IF;
  END LOOP;

  IF NOT pg_catalog.has_function_privilege('anon', 'public.is_company_verified(uuid)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated', 'public.is_company_verified(uuid)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.is_company_verified(uuid)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Missing expected EXECUTE grant on public.is_company_verified(uuid).';
  END IF;

  FOREACH v_fn_sig IN ARRAY ARRAY[
    'public.check_company_tax_identifier_status(text,text,text,uuid)',
    'public.get_my_sent_inquiry_companies(uuid[])'
  ]
  LOOP
    IF pg_catalog.has_function_privilege('anon', v_fn_sig, 'EXECUTE') THEN
      RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: anon must NOT have EXECUTE on %.', v_fn_sig;
    END IF;
    IF NOT pg_catalog.has_function_privilege('authenticated', v_fn_sig, 'EXECUTE')
       OR NOT pg_catalog.has_function_privilege('service_role', v_fn_sig, 'EXECUTE')
    THEN
      RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: authenticated/service_role missing EXECUTE on %.', v_fn_sig;
    END IF;
  END LOOP;

  -- 6d. Downstream public project policies decoupled from direct public.companies SELECT
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'company_projects'
      AND policyname = 'company_projects_public_select_published'
      AND cmd = 'SELECT'
      AND qual ILIKE '%is_company_verified%'
      AND qual NOT ILIKE '%companies%'
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'company_project_images'
      AND policyname = 'company_project_images_public_select_published'
      AND cmd = 'SELECT'
      AND qual ILIKE '%is_company_verified%'
      AND qual NOT ILIKE '%companies%'
  ) THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Project public SELECT policies were not decoupled via is_company_verified.';
  END IF;

  -- 6e. Confirm public.companies policies, ACLs, and trigger remain 100% unchanged in EXPAND
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'policyname', policyname,
        'permissive', permissive,
        'roles', roles,
        'cmd', cmd,
        'qual', qual,
        'with_check', with_check
      )
      ORDER BY policyname
    ),
    '[]'::jsonb
  )
  INTO v_after_companies_policies
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public' AND tablename = 'companies';

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'grantor', a.grantor::regrole::text,
        'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
        'privilege_type', a.privilege_type,
        'is_grantable', a.is_grantable
      )
      ORDER BY a.grantor::regrole::text,
               CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END,
               a.privilege_type, a.is_grantable
    ),
    '[]'::jsonb
  )
  INTO v_after_companies_acl
  FROM pg_catalog.pg_class c
  CROSS JOIN LATERAL pg_catalog.aclexplode(
    COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
  ) AS a
  WHERE c.oid = 'public.companies'::regclass;

  SELECT pg_catalog.pg_get_triggerdef(t.oid)
  INTO v_after_trigger_def
  FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.companies'::regclass
    AND t.tgname = 'prevent_company_self_verification_trigger'
    AND NOT t.tgisinternal
    AND t.tgenabled <> 'D';

  IF v_after_companies_policies IS DISTINCT FROM v_before_companies_policies
     OR v_after_companies_acl IS DISTINCT FROM v_before_companies_acl
     OR v_after_trigger_def IS DISTINCT FROM v_before_trigger_def
  THEN
    RAISE EXCEPTION 'SEC1RG0B2_VERIFY_FAIL: Out-of-scope modification detected on public.companies during EXPAND.';
  END IF;

  RAISE NOTICE 'SEC1RG0B2_EXPAND_OK: public_companies projection, contextual/duplicate RPCs, and project RLS helpers verified.';
END;
$wm_sec1rg0b2_expand$;
