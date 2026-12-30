-- =============================================================================
-- WolneMoce — SPRINT SEC.1B.3AT.2 (Hardened Candidate from SEC.1B.3AR.1)
-- EXCESSIVE PUBLIC TABLE PRIVILEGES CONTAINMENT
-- =============================================================================
-- Status: CANDIDATE FOR SYNTHETIC TESTS & ARCHITECTURAL REVIEW
--         DO NOT PLACE IN supabase/migrations/ OR EXECUTE ON STAGING/PROD YET
-- Finding: SEC-AUTH-002 (table-level technical privileges containment)
-- Target PostgreSQL: 17.x (staging: 17.12, synthetic verification: 17.11)
--
-- Scope (Audited SEC.1V deterministic 49-table boundary — K1):
--   - Expected audited tables in schema public: 49 (37 expected with excessive
--     privileges + 12 expected clean).
--   - Revokes ONLY the 4 technical privileges:
--       TRUNCATE, TRIGGER, MAINTAIN, REFERENCES
--     (plus defensive column-level REFERENCES revoke if still present in attacl)
--     EXCLUSIVELY from client roles: anon, authenticated
--     strictly per actual ACL entry, strictly RESTRICT (never REVOKE ALL,
--     never CASCADE, never REVOKE FROM PUBLIC).
--
-- Fail-Closed Blockers (checked BEFORE the first REVOKE):
--   - Guard 0  (K6): Active lock_timeout = 5000 ms and statement_timeout = 30000 ms.
--   - Guard 2a (K1): Missing table, invalid relkind, extension-owned table, or
--                    table owned by anon/authenticated.
--   - Guard 2b (K1): Unknown post-audit application table in schema public.
--   - Guard 2c (K1): Unexpected view / matview / foreign table in schema public.
--   - Guard 2d (K2): Any direct or effective PUBLIC technical privilege (table
--                    TRUNCATE/TRIGGER/MAINTAIN/REFERENCES or column REFERENCES)
--                    on any of the 49 audited tables. Automatic REVOKE FROM
--                    PUBLIC is disabled by policy.
--   - Guard 2e (K1): Any excessive technical privilege on any of the 12 clean tables.
--   - Guard 2f (K1): Foreign grantor (grantor <> current_user) on target grants.
--   - Guard 2g (K3): Any privilege path reachable by anon/authenticated via
--                    INHERIT (direct or multi-hop), SET ROLE (INHERIT FALSE /
--                    SET TRUE, multi-hop, or SET ROLE -> INHERIT), builtin
--                    roles (e.g. pg_maintain), superuser, or table ownership.
--
-- Transaction & Timeout Contract (K6):
--   - SET LOCAL lock_timeout = '5s' and SET LOCAL statement_timeout = '30s'
--     precede the DO block so statement_timeout governs the entire DO statement.
--   - MUST be executed inside an explicit transaction by the operator or verified
--     migration runner (no BEGIN/COMMIT embedded here; Supabase CLI runner
--     compatibility is a separate Release Gate criterion).
--   - Guard 0 verifies that active lock_timeout (5000 ms) and statement_timeout
--     (30000 ms) are in effect when entering DO. It rejects autocommit runs when
--     session defaults differ from 5s/30s, but pg_settings alone CANNOT prove
--     an explicit transaction if the session already had identical session-level
--     timeouts configured beforehand.
--
-- Guarantees Verified ATOMICALLY Inside This DO Block:
--   5a. Zero effective table-level TRUNCATE/TRIGGER/MAINTAIN/REFERENCES for
--       PUBLIC, anon, authenticated across all 49 audited tables.
--   5b. Zero effective column-level REFERENCES for PUBLIC, anon, authenticated
--       across all non-dropped columns of all 49 audited tables.
--   5c. Unchanged 49-table set and relrowsecurity / relforcerowsecurity flags.
--   5d. Unchanged effective table-level CRUD (SELECT/INSERT/UPDATE/DELETE)
--       for PUBLIC, anon, authenticated, service_role (incl. Web Push table).
--   5e. Unchanged effective column-level CRUD (SELECT/INSERT/UPDATE)
--       for PUBLIC, anon, authenticated, service_role.
--   5f. Unchanged full effective table (8) and column (4) privileges for
--       service_role and all other relevant/present non-client roles (K4).
--   5g. Zero unauthorized diffs in the full normalized out-of-scope ACL
--       snapshot across relacl (with NULL -> acldefault owner semantics) and
--       attacl for all 49 tables (grantor, grantee, privilege_type,
--       is_grantable) (K4).
--   5h. Defense-in-depth post-REVOKE re-check of K3 role reachability paths.
--
-- Guarantees Verified EXTERNALLY by Operator Preflight/Postflight (K8):
--   - Unchanged RLS policy definitions (incl. permissive), SQL function/proc
--     bodies, SECURITY DEFINER, proconfig and EXECUTE ACLs, trigger definitions
--     and tgenabled, ALL table constraints (not only FK), sequences and their
--     ACLs, pg_default_acl, pg_auth_members, and other schemas.
-- =============================================================================

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

do $wm_sec1b3a$
declare
  v_expected_excessive_tables constant text[] := array[
    'ad_campaigns',
    'admin_push_subscriptions',
    'billing_events',
    'blog_articles',
    'blog_posts',
    'branza_certyfikaty',
    'branza_podkategorie',
    'branza_technologie',
    'branze',
    'certyfikaty',
    'companies',
    'contact_messages',
    'firma_adresy',
    'firma_branze',
    'firma_opinie',
    'firma_subscriptions',
    'firma_verification_requests',
    'firma_weryfikacje',
    'firmy',
    'inquiries',
    'inquiry_attachments',
    'lead_unlocks',
    'monetization_products',
    'newsletter_subscribers',
    'oferta_certyfikaty',
    'oferta_podkategorie',
    'oferta_promotions',
    'oferty',
    'offer_images',
    'offers',
    'payment_transactions',
    'portal_events',
    'profiles',
    'rfq_contact_details',
    'rfq_inquiries',
    'service_requests',
    'subscription_plans'
  ];

  v_expected_clean_tables constant text[] := array[
    'auth_profile_errors',
    'capacity_request_interests',
    'capacity_requests',
    'company_certificates',
    'company_contact_messages',
    'company_contact_settings',
    'company_entitlement_changes',
    'company_plan_changes',
    'company_project_images',
    'company_projects',
    'company_verification_reviews',
    'plan_config'
  ];

  v_expected_tables text[];
  v_effective_check_roles constant text[] := array['public', 'anon', 'authenticated'];
  v_crud_roles constant text[] := array['public', 'anon', 'authenticated', 'service_role'];
  v_crud_privs constant text[] := array['SELECT', 'INSERT', 'UPDATE', 'DELETE'];
  v_col_crud_privs constant text[] := array['SELECT', 'INSERT', 'UPDATE'];
  v_excessive_privs constant text[] := array['TRUNCATE', 'TRIGGER', 'MAINTAIN', 'REFERENCES'];
  v_all_table_privs constant text[] := array[
    'SELECT', 'INSERT', 'UPDATE', 'DELETE',
    'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'
  ];
  v_all_col_privs constant text[] := array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES'];
  v_known_backend_roles constant text[] := array[
    'service_role',
    'authenticator',
    'supabase_admin',
    'supabase_auth_admin',
    'supabase_storage_admin',
    'dashboard_user',
    'postgres'
  ];

  v_exec_role_oid oid;
  v_anon_oid oid;
  v_auth_oid oid;
  v_other_roles text[];

  v_before_rls jsonb;
  v_after_rls jsonb;
  v_before_crud jsonb;
  v_after_crud jsonb;
  v_before_col_crud jsonb;
  v_after_col_crud jsonb;
  v_before_other_tbl jsonb;
  v_after_other_tbl jsonb;
  v_before_other_col jsonb;
  v_after_other_col jsonb;
  v_before_non_scope_acl jsonb;
  v_after_non_scope_acl jsonb;
  v_before_target_acl jsonb;
  v_after_target_acl jsonb;
  v_revoked_manifest jsonb;
  v_revoked_manifest_md5 text;

  v_tbl record;
  v_grantee record;
  v_priv_list text;
  v_ref_cols text;
  v_blocker text;
  v_violations text;
  v_diff text;
  v_revoked_stmts integer := 0;
  v_revoked_col_stmts integer := 0;
  v_revoked_tbl_acl_count integer := 0;
  v_revoked_col_acl_count integer := 0;
  v_revoked_acl_count integer := 0;
begin
  -- ---------------------------------------------------------------------------
  -- 0. Guard (K6): verify required timeout settings are active before any work
  --    Note: pg_settings proves active values (5000ms / 30000ms) and blocks
  --    autocommit when session defaults differ, but cannot distinguish
  --    autocommit if identical session-level timeouts were pre-configured.
  -- ---------------------------------------------------------------------------
  if (select setting from pg_catalog.pg_settings where name = 'lock_timeout') <> '5000'
     or (select setting from pg_catalog.pg_settings where name = 'statement_timeout') <> '30000'
  then
    raise exception 'SEC1B3A_GUARD_FAIL: Active lock_timeout=5s (5000ms) and statement_timeout=30s (30000ms) must be set before DO inside an explicit transaction (got lock_timeout=%ms, statement_timeout=%ms).',
      (select setting from pg_catalog.pg_settings where name = 'lock_timeout'),
      (select setting from pg_catalog.pg_settings where name = 'statement_timeout');
  end if;

  -- Self-check static deterministic lists (37 + 12 = 49 distinct tables)
  v_expected_tables := v_expected_excessive_tables || v_expected_clean_tables;
  if pg_catalog.array_length(v_expected_excessive_tables, 1) <> 37
     or pg_catalog.array_length(v_expected_clean_tables, 1) <> 12
     or (select pg_catalog.count(distinct t) from unnest(v_expected_tables) as t) <> 49
  then
    raise exception 'SEC1B3A_GUARD_FAIL: Internal expected table lists are inconsistent.';
  end if;

  -- ---------------------------------------------------------------------------
  -- 1. Resolve role OIDs & verify required roles exist
  -- ---------------------------------------------------------------------------
  select oid into v_exec_role_oid from pg_catalog.pg_roles where rolname = current_user;
  select oid into v_anon_oid from pg_catalog.pg_roles where rolname = 'anon';
  select oid into v_auth_oid from pg_catalog.pg_roles where rolname = 'authenticated';

  if v_exec_role_oid is null
     or v_anon_oid is null
     or v_auth_oid is null
     or not exists (select 1 from pg_catalog.pg_roles where rolname = 'service_role')
  then
    raise exception 'SEC1B3A_GUARD_FAIL: Required roles (current_user, anon, authenticated, service_role) not found.';
  end if;

  -- Guard: client roles must never be superusers
  if exists (
    select 1 from pg_catalog.pg_roles
    where oid in (v_anon_oid, v_auth_oid) and rolsuper = true
  ) then
    raise exception 'SEC1B3A_BLOCKER: Client role (anon or authenticated) has SUPERUSER attribute.';
  end if;

  -- ---------------------------------------------------------------------------
  -- 2. Strict Scope & Fail-Closed Blocker Guards (BEFORE any REVOKE)
  -- ---------------------------------------------------------------------------

  -- 2a. Every audited table (49) must exist as relkind in ('r','p'),
  --     non-extension, and not owned by anon or authenticated.
  select pg_catalog.string_agg(m.issue, ', ' order by m.issue)
  into v_blocker
  from (
    select e.tbl || ':' ||
           case
             when c.oid is null then 'MISSING'
             when c.relkind not in ('r', 'p') then 'INVALID_RELKIND(' || c.relkind::text || ')'
             when exists (
               select 1 from pg_catalog.pg_depend d
               where d.classid = 'pg_catalog.pg_class'::regclass
                 and d.objid = c.oid and d.deptype = 'e'
             ) then 'EXTENSION_OWNED'
             when c.relowner in (v_anon_oid, v_auth_oid) then 'OWNED_BY_CLIENT_ROLE'
             else 'OK'
           end as issue
    from unnest(v_expected_tables) as e(tbl)
    left join (
      select c2.oid, c2.relname, c2.relkind, c2.relowner
      from pg_catalog.pg_class c2
      join pg_catalog.pg_namespace n2 on n2.oid = c2.relnamespace
      where n2.nspname = 'public'
    ) c on c.relname = e.tbl
  ) m
  where m.issue not like '%:OK';

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Expected SEC.1V 49-table scope mismatch: %', v_blocker;
  end if;

  -- 2b. Reject unknown application tables created after SEC.1V audit
  select pg_catalog.string_agg(c.relname, ', ' order by c.relname)
  into v_blocker
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not exists (
      select 1 from pg_catalog.pg_depend d
      where d.classid = 'pg_catalog.pg_class'::regclass
        and d.objid = c.oid and d.deptype = 'e'
    )
    and not (c.relname = any(v_expected_tables));

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Unknown table(s) in schema public outside audited SEC.1V 49-table scope: %', v_blocker;
  end if;

  -- 2c. Reject unexpected views / materialized views / foreign tables in schema public
  select pg_catalog.string_agg(c.relname || '(' || c.relkind::text || ')', ', ' order by c.relname)
  into v_blocker
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('v', 'm', 'f')
    and not exists (
      select 1 from pg_catalog.pg_depend d
      where d.classid = 'pg_catalog.pg_class'::regclass
        and d.objid = c.oid and d.deptype = 'e'
    );

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Unexpected non-table relation(s) (view/matview/foreign table) in schema public: %', v_blocker;
  end if;

  -- 2d. K2: PUBLIC as fail-closed blocker (BEFORE any REVOKE).
  --     Detect any direct relacl/attacl grant to PUBLIC (grantee=0) or effective
  --     PUBLIC privilege within the 4 technical privileges + column REFERENCES.
  select pg_catalog.string_agg(x.entry, ', ' order by x.entry)
  into v_blocker
  from (
    select c.relname || '[TABLE_ACL]:PUBLIC:' || a.privilege_type ||
           '(grantor=' || a.grantor::regrole::text || ')' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(c.relacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and a.grantee = 0::oid
      and a.privilege_type = any(v_excessive_privs)
    union all
    select c.relname || '.' || att.attname || '[COL_ACL]:PUBLIC:REFERENCES' ||
           '(grantor=' || a.grantor::regrole::text || ')' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and a.grantee = 0::oid
      and a.privilege_type = 'REFERENCES'
    union all
    select c.relname || '[EFFECTIVE]:PUBLIC:' || p.priv_name as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_excessive_privs) as p(priv_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_table_privilege('public'::name, c.oid, p.priv_name)
    union all
    select c.relname || '.*[EFFECTIVE]:PUBLIC:COL_REFERENCES' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_any_column_privilege('public'::name, c.oid, 'REFERENCES')
  ) x;

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Target PUBLIC technical privilege(s) detected (automatic REVOKE FROM PUBLIC is disabled by policy): %', v_blocker;
  end if;

  -- 2e. Reject unexpected excessive privileges on any of the 12 clean tables
  select pg_catalog.string_agg(x.entry, ', ' order by x.entry)
  into v_blocker
  from (
    select c.relname || ':' || r.role_name || ':' || p.priv_name as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_effective_check_roles) as r(role_name)
    cross join unnest(v_excessive_privs) as p(priv_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_clean_tables)
      and pg_catalog.has_table_privilege(r.role_name::name, c.oid, p.priv_name)
    union all
    select c.relname || '.*:' || r.role_name || ':COL_REFERENCES' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_effective_check_roles) as r(role_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_clean_tables)
      and pg_catalog.has_any_column_privilege(r.role_name::name, c.oid, 'REFERENCES')
  ) x;

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Unexpected excessive privilege(s) on table(s) expected to be clean: %', v_blocker;
  end if;

  -- 2f. Reject foreign grantors (grantor <> current_user) for target client grants
  --     (table-level relacl and column-level attacl REFERENCES) across all 49 tables
  select pg_catalog.string_agg(x.entry, ', ' order by x.entry)
  into v_blocker
  from (
    select c.relname || '[TABLE]:' || a.grantee::regrole::text ||
           ':' || a.privilege_type || '(grantor=' || a.grantor::regrole::text || ')' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(c.relacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and a.grantee in (v_anon_oid, v_auth_oid)
      and a.privilege_type = any(v_excessive_privs)
      and a.grantor <> v_exec_role_oid
    union all
    select c.relname || '.' || att.attname || '[COL]:' || a.grantee::regrole::text ||
           ':REFERENCES(grantor=' || a.grantor::regrole::text || ')' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and a.grantee in (v_anon_oid, v_auth_oid)
      and a.privilege_type = 'REFERENCES'
      and a.grantor <> v_exec_role_oid
  ) x;

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Excessive privilege(s) granted by foreign grantor (current_user=%): %', current_user, v_blocker;
  end if;

  -- 2g. K3: Detect any reachable role privilege path via INHERIT (direct or
  --     multi-hop), SET ROLE (INHERIT FALSE / SET TRUE, multi-hop, or
  --     SET ROLE -> INHERIT), builtin roles (e.g. pg_maintain), superuser,
  --     or table ownership reachable by anon/authenticated.
  with recursive seed_clients(client_oid, client_name) as (
    values (v_anon_oid, 'anon'::text), (v_auth_oid, 'authenticated'::text)
  ),
  role_graph as (
    select s.client_oid,
           s.client_name,
           m.roleid as target_oid,
           m.inherit_option as can_inherit,
           m.set_option as can_set,
           false as via_set_then_inherit,
           array[s.client_oid, m.roleid] as path_oids
    from seed_clients s
    join pg_catalog.pg_auth_members m on m.member = s.client_oid
    where m.inherit_option or m.set_option
    union all
    select g.client_oid,
           g.client_name,
           m.roleid as target_oid,
           (g.can_inherit and m.inherit_option) as can_inherit,
           (g.can_set and m.set_option) as can_set,
           ((g.can_set or g.via_set_then_inherit) and m.inherit_option) as via_set_then_inherit,
           g.path_oids || m.roleid as path_oids
    from role_graph g
    join pg_catalog.pg_auth_members m on m.member = g.target_oid
    where not (m.roleid = any(g.path_oids))
      and (
        (g.can_inherit and m.inherit_option)
        or (g.can_set and m.set_option)
        or ((g.can_set or g.via_set_then_inherit) and m.inherit_option)
      )
  ),
  reachable_roles as (
    select g.client_oid,
           g.client_name,
           g.target_oid,
           r.rolname as target_name,
           r.rolsuper as target_super,
           bool_or(g.can_inherit) as via_inherit,
           bool_or(g.can_set) as via_set,
           bool_or(g.via_set_then_inherit) as via_set_inherit
    from role_graph g
    join pg_catalog.pg_roles r on r.oid = g.target_oid
    where g.target_oid <> g.client_oid
    group by g.client_oid, g.client_name, g.target_oid, r.rolname, r.rolsuper
    union
    select s.client_oid,
           s.client_name,
           r.oid as target_oid,
           r.rolname as target_name,
           r.rolsuper as target_super,
           pg_catalog.pg_has_role(s.client_oid, r.oid, 'USAGE') as via_inherit,
           pg_catalog.pg_has_role(s.client_oid, r.oid, 'SET') as via_set,
           false as via_set_inherit
    from seed_clients s
    join pg_catalog.pg_roles r on r.oid <> s.client_oid
    where pg_catalog.pg_has_role(s.client_oid, r.oid, 'USAGE')
       or pg_catalog.pg_has_role(s.client_oid, r.oid, 'SET')
  ),
  reachable_agg as (
    select client_oid,
           client_name,
           target_oid,
           target_name,
           target_super,
           bool_or(via_inherit) as via_inherit,
           bool_or(via_set) as via_set,
           bool_or(via_set_inherit) as via_set_inherit
    from reachable_roles
    group by client_oid, client_name, target_oid, target_name, target_super
  ),
  findings as (
    select ra.client_name || '->' || ra.target_name ||
           '(inherit=' || ra.via_inherit::text ||
           ',set=' || ra.via_set::text ||
           ',set_inherit=' || ra.via_set_inherit::text ||
           '):SUPERUSER' as issue
    from reachable_agg ra
    where ra.target_super = true
    union all
    select ra.client_name || '->' || ra.target_name ||
           '(inherit=' || ra.via_inherit::text ||
           ',set=' || ra.via_set::text ||
           ',set_inherit=' || ra.via_set_inherit::text ||
           '):OWNER:' || c.relname as issue
    from reachable_agg ra
    join pg_catalog.pg_class c on c.relowner = ra.target_oid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
    union all
    select ra.client_name || '->' || ra.target_name ||
           '(inherit=' || ra.via_inherit::text ||
           ',set=' || ra.via_set::text ||
           ',set_inherit=' || ra.via_set_inherit::text ||
           '):' || c.relname || ':' || p.priv_name as issue
    from reachable_agg ra
    join pg_catalog.pg_class c on true
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_excessive_privs) as p(priv_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_table_privilege(ra.target_oid, c.oid, p.priv_name)
    union all
    select ra.client_name || '->' || ra.target_name ||
           '(inherit=' || ra.via_inherit::text ||
           ',set=' || ra.via_set::text ||
           ',set_inherit=' || ra.via_set_inherit::text ||
           '):' || c.relname || '.*:COL_REFERENCES' as issue
    from reachable_agg ra
    join pg_catalog.pg_class c on true
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_any_column_privilege(ra.target_oid, c.oid, 'REFERENCES')
  )
  select pg_catalog.string_agg(f.issue, ', ')
  into v_blocker
  from (
    select distinct issue from findings order by issue limit 25
  ) f;

  if v_blocker is not null then
    raise exception 'SEC1B3A_BLOCKER: Reachable role privilege path detected via INHERIT/SET ROLE/ownership/builtin role: %', v_blocker;
  end if;

  -- ---------------------------------------------------------------------------
  -- 3. Capture BEFORE snapshots (all 49 audited tables) — K4, K5, K7
  -- ---------------------------------------------------------------------------

  -- Dynamic set of all relevant non-client roles present in the cluster (K4):
  -- known backend roles + all non-pg_* roles + any role appearing as owner,
  -- grantor, or grantee in relacl/attacl of any of the 49 tables (excluding
  -- anon and authenticated).
  with relevant_roles as (
    select pr.rolname
    from pg_catalog.pg_roles pr
    where pr.oid not in (v_anon_oid, v_auth_oid)
      and (
        pr.rolname = any(v_known_backend_roles)
        or pr.rolname not like 'pg\_%' escape '\'
      )
    union
    select pr.rolname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_roles pr on pr.oid = c.relowner
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pr.oid not in (v_anon_oid, v_auth_oid)
    union
    select pr.rolname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))) as a
    join pg_catalog.pg_roles pr on pr.oid in (a.grantee, a.grantor)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pr.oid not in (v_anon_oid, v_auth_oid)
    union
    select pr.rolname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    join pg_catalog.pg_roles pr on pr.oid in (a.grantee, a.grantor)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pr.oid not in (v_anon_oid, v_auth_oid)
  )
  select pg_catalog.array_agg(rolname order by rolname)
  into v_other_roles
  from relevant_roles;

  -- 3a. RLS flags BEFORE
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'rls', c.relrowsecurity,
        'force_rls', c.relforcerowsecurity
      )
      order by c.relname
    ),
    '[]'::jsonb
  )
  into v_before_rls
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  -- 3b. Table-level CRUD BEFORE (per table x role x individual privilege)
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_table_privilege(r.role_name::name, c.oid, p.priv_name)
      )
      order by c.relname, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_before_crud
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join unnest(v_crud_roles) as r(role_name)
  cross join unnest(v_crud_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  -- 3c. Column-level CRUD (SELECT/INSERT/UPDATE) BEFORE
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'col', att.attname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_column_privilege(r.role_name::name, c.oid, att.attnum, p.priv_name)
      )
      order by c.relname, att.attnum, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_before_col_crud
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute att
    on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
  cross join unnest(v_crud_roles) as r(role_name)
  cross join unnest(v_col_crud_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  -- 3d. All relevant non-client roles (backend + other present roles) full 8 table privileges BEFORE
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_table_privilege(r.role_name::name, c.oid, p.priv_name)
      )
      order by c.relname, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_before_other_tbl
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join unnest(v_other_roles) as r(role_name)
  cross join unnest(v_all_table_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  -- 3e. All relevant non-client roles full 4 column privileges BEFORE
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'col', att.attname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_column_privilege(r.role_name::name, c.oid, att.attnum, p.priv_name)
      )
      order by c.relname, att.attnum, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_before_other_col
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute att
    on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
  cross join unnest(v_other_roles) as r(role_name)
  cross join unnest(v_all_col_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  -- 3f. K4: Full normalized ACL snapshot outside approved revocation scope BEFORE
  --     Includes relacl (normalizing NULL relacl via acldefault('r', relowner))
  --     and attacl across all 49 tables, preserving grantor, grantee,
  --     privilege_type, and is_grantable.
  with non_scope_acl as (
    select 'TABLE'::text as scope,
           c.relname as tbl,
           ''::text as col,
           a.grantor::regrole::text as grantor_role,
           case when a.grantee = 0::oid then 'PUBLIC' else a.grantee::regrole::text end as grantee_role,
           a.privilege_type as priv,
           a.is_grantable as grantable
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(
      coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and not (
        a.grantee in (v_anon_oid, v_auth_oid)
        and a.privilege_type = any(v_excessive_privs)
      )
    union all
    select 'COLUMN'::text as scope,
           c.relname as tbl,
           att.attname as col,
           a.grantor::regrole::text as grantor_role,
           case when a.grantee = 0::oid then 'PUBLIC' else a.grantee::regrole::text end as grantee_role,
           a.privilege_type as priv,
           a.is_grantable as grantable
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and not (
        a.grantee in (v_anon_oid, v_auth_oid)
        and a.privilege_type = 'REFERENCES'
      )
  )
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'scope', x.scope,
        'table', x.tbl,
        'col', x.col,
        'grantor', x.grantor_role,
        'grantee', x.grantee_role,
        'priv', x.priv,
        'grantable', x.grantable
      )
      order by x.scope, x.tbl, x.col, x.grantee_role, x.priv, x.grantor_role, x.grantable
    ),
    '[]'::jsonb
  )
  into v_before_non_scope_acl
  from non_scope_acl x;

  -- 3g. Target ACL entries present BEFORE (K5 & K7 — exact manifest baseline)
  --     Captures both relacl and attacl entries BEFORE any REVOKE so automatic
  --     column REFERENCES removal on table-level REVOKE is recorded accurately.
  with target_acl as (
    select n.nspname as schema_name,
           c.relname as table_name,
           null::text as column_name,
           'TABLE'::text as grant_scope,
           a.privilege_type,
           a.grantor::regrole::text as grantor_role,
           a.grantee::regrole::text as grantee_role,
           a.is_grantable,
           pg_catalog.format(
             'GRANT %s ON TABLE %I.%I TO %I%s;',
             a.privilege_type,
             n.nspname,
             c.relname,
             a.grantee::regrole::text,
             case when a.is_grantable then ' WITH GRANT OPTION' else '' end
           ) as rollback_sql
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(c.relacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_excessive_tables)
      and a.grantee in (v_anon_oid, v_auth_oid)
      and a.privilege_type = any(v_excessive_privs)
    union all
    select n.nspname as schema_name,
           c.relname as table_name,
           att.attname as column_name,
           'COLUMN'::text as grant_scope,
           a.privilege_type,
           a.grantor::regrole::text as grantor_role,
           a.grantee::regrole::text as grantee_role,
           a.is_grantable,
           pg_catalog.format(
             'GRANT REFERENCES (%I) ON TABLE %I.%I TO %I%s;',
             att.attname,
             n.nspname,
             c.relname,
             a.grantee::regrole::text,
             case when a.is_grantable then ' WITH GRANT OPTION' else '' end
           ) as rollback_sql
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_excessive_tables)
      and a.grantee in (v_anon_oid, v_auth_oid)
      and a.privilege_type = 'REFERENCES'
  )
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'schema_name', x.schema_name,
        'table_name', x.table_name,
        'column_name', x.column_name,
        'grant_scope', x.grant_scope,
        'privilege_type', x.privilege_type,
        'grantor_role', x.grantor_role,
        'grantee_role', x.grantee_role,
        'is_grantable', x.is_grantable,
        'rollback_sql', x.rollback_sql
      )
      order by x.grantor_role, x.table_name, x.grant_scope, x.column_name nulls first, x.grantee_role, x.privilege_type
    ),
    '[]'::jsonb
  )
  into v_before_target_acl
  from target_acl x;

  -- ---------------------------------------------------------------------------
  -- 4. Targeted REVOKE strictly on the 37 expected tables for anon/authenticated
  --    K2: NO REVOKE FROM PUBLIC path exists here.
  --    K5: Table-level REVOKE runs first; column-level REFERENCES then re-reads
  --        fresh pg_attribute.attacl so any column REFERENCES automatically
  --        cleared by table-level REVOKE REFERENCES is not redundantly revoked,
  --        while standalone column REFERENCES grants are explicitly revoked.
  --        All actually removed ACL entries (table + column) are recorded by
  --        the BEFORE EXCEPT AFTER manifest diff.
  -- ---------------------------------------------------------------------------
  for v_tbl in
    select n.nspname, c.relname, c.oid, c.relacl
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = any(v_expected_excessive_tables)
    order by c.relname
  loop
    for v_grantee in
      select * from (values
        (v_anon_oid, 'anon'::text),
        (v_auth_oid, 'authenticated'::text)
      ) as g(grantee_oid, grantee_name)
    loop
      -- 4a. Table-level REVOKE strictly for privileges actually present in relacl
      select pg_catalog.string_agg(distinct a.privilege_type, ', ' order by a.privilege_type)
      into v_priv_list
      from pg_catalog.aclexplode(v_tbl.relacl) as a
      where a.grantee = v_grantee.grantee_oid
        and a.privilege_type = any(v_excessive_privs);

      if v_priv_list is not null then
        execute pg_catalog.format(
          'REVOKE %s ON TABLE %I.%I FROM %I RESTRICT',
          v_priv_list,
          v_tbl.nspname,
          v_tbl.relname,
          v_grantee.grantee_name
        );
        v_revoked_stmts := v_revoked_stmts + 1;
      end if;

      -- 4b. Column-level REFERENCES REVOKE strictly for columns STILL present in attacl
      select pg_catalog.string_agg(pg_catalog.quote_ident(att.attname), ', ' order by att.attnum)
      into v_ref_cols
      from pg_catalog.pg_attribute att
      where att.attrelid = v_tbl.oid
        and att.attnum > 0
        and not att.attisdropped
        and exists (
          select 1
          from pg_catalog.aclexplode(att.attacl) as a
          where a.grantee = v_grantee.grantee_oid
            and a.privilege_type = 'REFERENCES'
        );

      if v_ref_cols is not null then
        execute pg_catalog.format(
          'REVOKE REFERENCES (%s) ON TABLE %I.%I FROM %I RESTRICT',
          v_ref_cols,
          v_tbl.nspname,
          v_tbl.relname,
          v_grantee.grantee_name
        );
        v_revoked_col_stmts := v_revoked_col_stmts + 1;
      end if;
    end loop;
  end loop;

  -- ---------------------------------------------------------------------------
  -- 5. Post-change fail-closed atomic assertions (all 49 audited tables)
  -- ---------------------------------------------------------------------------

  -- 5a. Zero effective table-level TRUNCATE, TRIGGER, MAINTAIN, REFERENCES
  select pg_catalog.string_agg(v.entry, ', ')
  into v_violations
  from (
    select c.relname || ':' || r.role_name || ':' || p.priv_name as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_effective_check_roles) as r(role_name)
    cross join unnest(v_excessive_privs) as p(priv_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_table_privilege(r.role_name::name, c.oid, p.priv_name)
    order by c.relname, r.role_name, p.priv_name
    limit 25
  ) v;

  if v_violations is not null then
    raise exception 'SEC1B3A_ASSERT_FAIL: Effective excessive table privileges remain: %', v_violations;
  end if;

  -- 5b. Zero effective column-level REFERENCES (per-column & any-column)
  select pg_catalog.string_agg(v.entry, ', ')
  into v_violations
  from (
    select c.relname || '.' || att.attname || ':' || r.role_name || ':REFERENCES' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join unnest(v_effective_check_roles) as r(role_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_column_privilege(r.role_name::name, c.oid, att.attnum, 'REFERENCES')
    union all
    select c.relname || '.*:' || r.role_name || ':ANY_COLUMN_REFERENCES' as entry
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_effective_check_roles) as r(role_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and pg_catalog.has_any_column_privilege(r.role_name::name, c.oid, 'REFERENCES')
    order by 1
    limit 25
  ) v;

  if v_violations is not null then
    raise exception 'SEC1B3A_ASSERT_FAIL: Effective column-level REFERENCES privileges remain: %', v_violations;
  end if;

  -- 5c. 49-table set and RLS flags unchanged
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'rls', c.relrowsecurity,
        'force_rls', c.relforcerowsecurity
      )
      order by c.relname
    ),
    '[]'::jsonb
  )
  into v_after_rls
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  if v_after_rls is distinct from v_before_rls then
    raise exception 'SEC1B3A_ASSERT_FAIL: Table set or RLS flags changed unexpectedly.';
  end if;

  -- 5d. Table-level CRUD unchanged per table and per role (incl. Web Push)
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_table_privilege(r.role_name::name, c.oid, p.priv_name)
      )
      order by c.relname, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_after_crud
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join unnest(v_crud_roles) as r(role_name)
  cross join unnest(v_crud_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  if v_after_crud is distinct from v_before_crud then
    select pg_catalog.string_agg(elem::text, '; ')
    into v_diff
    from (
      select elem from pg_catalog.jsonb_array_elements(v_after_crud) as elem
      except
      select elem from pg_catalog.jsonb_array_elements(v_before_crud) as elem
      limit 20
    ) d;
    raise exception 'SEC1B3A_ASSERT_FAIL: Table-level CRUD privileges changed unexpectedly: %', v_diff;
  end if;

  -- 5e. Column-level CRUD (SELECT/INSERT/UPDATE) unchanged per table x column x role
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'col', att.attname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_column_privilege(r.role_name::name, c.oid, att.attnum, p.priv_name)
      )
      order by c.relname, att.attnum, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_after_col_crud
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute att
    on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
  cross join unnest(v_crud_roles) as r(role_name)
  cross join unnest(v_col_crud_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  if v_after_col_crud is distinct from v_before_col_crud then
    select pg_catalog.string_agg(elem::text, '; ')
    into v_diff
    from (
      select elem from pg_catalog.jsonb_array_elements(v_after_col_crud) as elem
      except
      select elem from pg_catalog.jsonb_array_elements(v_before_col_crud) as elem
      limit 20
    ) d;
    raise exception 'SEC1B3A_ASSERT_FAIL: Column-level SELECT/INSERT/UPDATE privileges changed unexpectedly: %', v_diff;
  end if;

  -- 5f. All relevant non-client roles full table (8) and column (4) privileges unchanged (K4)
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_table_privilege(r.role_name::name, c.oid, p.priv_name)
      )
      order by c.relname, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_after_other_tbl
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join unnest(v_other_roles) as r(role_name)
  cross join unnest(v_all_table_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  if v_after_other_tbl is distinct from v_before_other_tbl then
    select pg_catalog.string_agg(elem::text, '; ')
    into v_diff
    from (
      select elem from pg_catalog.jsonb_array_elements(v_after_other_tbl) as elem
      except
      select elem from pg_catalog.jsonb_array_elements(v_before_other_tbl) as elem
      limit 20
    ) d;
    raise exception 'SEC1B3A_ASSERT_FAIL: Effective table privileges of backend/other roles changed: %', v_diff;
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'table', c.relname,
        'col', att.attname,
        'role', r.role_name,
        'priv', p.priv_name,
        'has', pg_catalog.has_column_privilege(r.role_name::name, c.oid, att.attnum, p.priv_name)
      )
      order by c.relname, att.attnum, r.role_name, p.priv_name
    ),
    '[]'::jsonb
  )
  into v_after_other_col
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join pg_catalog.pg_attribute att
    on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
  cross join unnest(v_other_roles) as r(role_name)
  cross join unnest(v_all_col_privs) as p(priv_name)
  where n.nspname = 'public'
    and c.relname = any(v_expected_tables);

  if v_after_other_col is distinct from v_before_other_col then
    select pg_catalog.string_agg(elem::text, '; ')
    into v_diff
    from (
      select elem from pg_catalog.jsonb_array_elements(v_after_other_col) as elem
      except
      select elem from pg_catalog.jsonb_array_elements(v_before_other_col) as elem
      limit 20
    ) d;
    raise exception 'SEC1B3A_ASSERT_FAIL: Effective column privileges of backend/other roles changed: %', v_diff;
  end if;

  -- 5g. K4: Full normalized out-of-scope ACL snapshot unchanged (relacl + attacl)
  with non_scope_acl as (
    select 'TABLE'::text as scope,
           c.relname as tbl,
           ''::text as col,
           a.grantor::regrole::text as grantor_role,
           case when a.grantee = 0::oid then 'PUBLIC' else a.grantee::regrole::text end as grantee_role,
           a.privilege_type as priv,
           a.is_grantable as grantable
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(
      coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and not (
        a.grantee in (v_anon_oid, v_auth_oid)
        and a.privilege_type = any(v_excessive_privs)
      )
    union all
    select 'COLUMN'::text as scope,
           c.relname as tbl,
           att.attname as col,
           a.grantor::regrole::text as grantor_role,
           case when a.grantee = 0::oid then 'PUBLIC' else a.grantee::regrole::text end as grantee_role,
           a.privilege_type as priv,
           a.is_grantable as grantable
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and not (
        a.grantee in (v_anon_oid, v_auth_oid)
        and a.privilege_type = 'REFERENCES'
      )
  )
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'scope', x.scope,
        'table', x.tbl,
        'col', x.col,
        'grantor', x.grantor_role,
        'grantee', x.grantee_role,
        'priv', x.priv,
        'grantable', x.grantable
      )
      order by x.scope, x.tbl, x.col, x.grantee_role, x.priv, x.grantor_role, x.grantable
    ),
    '[]'::jsonb
  )
  into v_after_non_scope_acl
  from non_scope_acl x;

  if v_after_non_scope_acl is distinct from v_before_non_scope_acl then
    select pg_catalog.string_agg(d.entry, '; ')
    into v_diff
    from (
      select 'ADDED:' || elem::text as entry
      from (
        select elem from pg_catalog.jsonb_array_elements(v_after_non_scope_acl) as elem
        except
        select elem from pg_catalog.jsonb_array_elements(v_before_non_scope_acl) as elem
      ) a
      union all
      select 'REMOVED:' || elem::text as entry
      from (
        select elem from pg_catalog.jsonb_array_elements(v_before_non_scope_acl) as elem
        except
        select elem from pg_catalog.jsonb_array_elements(v_after_non_scope_acl) as elem
      ) r
      limit 20
    ) d;
    raise exception 'SEC1B3A_ASSERT_FAIL: Normalized out-of-scope ACL snapshot changed unexpectedly: %', v_diff;
  end if;

  -- 5h. K3 defense-in-depth: verify zero reachable INHERIT / SET ROLE / builtin
  --     role technical privilege paths remain after REVOKE.
  with recursive seed_clients(client_oid, client_name) as (
    values (v_anon_oid, 'anon'::text), (v_auth_oid, 'authenticated'::text)
  ),
  role_graph as (
    select s.client_oid,
           s.client_name,
           m.roleid as target_oid,
           m.inherit_option as can_inherit,
           m.set_option as can_set,
           false as via_set_then_inherit,
           array[s.client_oid, m.roleid] as path_oids
    from seed_clients s
    join pg_catalog.pg_auth_members m on m.member = s.client_oid
    where m.inherit_option or m.set_option
    union all
    select g.client_oid,
           g.client_name,
           m.roleid as target_oid,
           (g.can_inherit and m.inherit_option) as can_inherit,
           (g.can_set and m.set_option) as can_set,
           ((g.can_set or g.via_set_then_inherit) and m.inherit_option) as via_set_then_inherit,
           g.path_oids || m.roleid as path_oids
    from role_graph g
    join pg_catalog.pg_auth_members m on m.member = g.target_oid
    where not (m.roleid = any(g.path_oids))
      and (
        (g.can_inherit and m.inherit_option)
        or (g.can_set and m.set_option)
        or ((g.can_set or g.via_set_then_inherit) and m.inherit_option)
      )
  ),
  reachable_roles as (
    select distinct g.client_name, g.target_oid
    from role_graph g
    where g.target_oid <> g.client_oid
    union
    select s.client_name, r.oid as target_oid
    from seed_clients s
    join pg_catalog.pg_roles r on r.oid <> s.client_oid
    where pg_catalog.pg_has_role(s.client_oid, r.oid, 'USAGE')
       or pg_catalog.pg_has_role(s.client_oid, r.oid, 'SET')
  )
  select pg_catalog.string_agg(v.entry, ', ')
  into v_violations
  from (
    select distinct rr.client_name || '->' || rr.target_oid::regrole::text || ':' || c.relname || ':' || p.priv_name as entry
    from reachable_roles rr
    join pg_catalog.pg_class c on true
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join unnest(v_excessive_privs) as p(priv_name)
    where n.nspname = 'public'
      and c.relname = any(v_expected_tables)
      and (
        pg_catalog.has_table_privilege(rr.target_oid, c.oid, p.priv_name)
        or (p.priv_name = 'REFERENCES' and pg_catalog.has_any_column_privilege(rr.target_oid, c.oid, 'REFERENCES'))
      )
    order by 1
    limit 25
  ) v;

  if v_violations is not null then
    raise exception 'SEC1B3A_ASSERT_FAIL: Reachable role technical privilege path remains after REVOKE: %', v_violations;
  end if;

  -- Compute deterministic REVOKED_GRANTS_MANIFEST (BEFORE EXCEPT AFTER) — K5, K7
  with target_acl as (
    select n.nspname as schema_name,
           c.relname as table_name,
           null::text as column_name,
           'TABLE'::text as grant_scope,
           a.privilege_type,
           a.grantor::regrole::text as grantor_role,
           a.grantee::regrole::text as grantee_role,
           a.is_grantable,
           pg_catalog.format(
             'GRANT %s ON TABLE %I.%I TO %I%s;',
             a.privilege_type,
             n.nspname,
             c.relname,
             a.grantee::regrole::text,
             case when a.is_grantable then ' WITH GRANT OPTION' else '' end
           ) as rollback_sql
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    cross join lateral pg_catalog.aclexplode(c.relacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_excessive_tables)
      and a.grantee in (v_anon_oid, v_auth_oid)
      and a.privilege_type = any(v_excessive_privs)
    union all
    select n.nspname as schema_name,
           c.relname as table_name,
           att.attname as column_name,
           'COLUMN'::text as grant_scope,
           a.privilege_type,
           a.grantor::regrole::text as grantor_role,
           a.grantee::regrole::text as grantee_role,
           a.is_grantable,
           pg_catalog.format(
             'GRANT REFERENCES (%I) ON TABLE %I.%I TO %I%s;',
             att.attname,
             n.nspname,
             c.relname,
             a.grantee::regrole::text,
             case when a.is_grantable then ' WITH GRANT OPTION' else '' end
           ) as rollback_sql
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    join pg_catalog.pg_attribute att
      on att.attrelid = c.oid and att.attnum > 0 and not att.attisdropped
    cross join lateral pg_catalog.aclexplode(att.attacl) as a
    where n.nspname = 'public'
      and c.relname = any(v_expected_excessive_tables)
      and a.grantee in (v_anon_oid, v_auth_oid)
      and a.privilege_type = 'REFERENCES'
  )
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'schema_name', x.schema_name,
        'table_name', x.table_name,
        'column_name', x.column_name,
        'grant_scope', x.grant_scope,
        'privilege_type', x.privilege_type,
        'grantor_role', x.grantor_role,
        'grantee_role', x.grantee_role,
        'is_grantable', x.is_grantable,
        'rollback_sql', x.rollback_sql
      )
      order by x.grantor_role, x.table_name, x.grant_scope, x.column_name nulls first, x.grantee_role, x.privilege_type
    ),
    '[]'::jsonb
  )
  into v_after_target_acl
  from target_acl x;

  with revoked_rows as (
    select elem from pg_catalog.jsonb_array_elements(v_before_target_acl) as elem
    except
    select elem from pg_catalog.jsonb_array_elements(v_after_target_acl) as elem
  )
  select coalesce(
           pg_catalog.jsonb_agg(
             elem
             order by elem->>'grantor_role', elem->>'table_name', elem->>'grant_scope',
                      elem->>'column_name' nulls first, elem->>'grantee_role', elem->>'privilege_type'
           ),
           '[]'::jsonb
         ),
         pg_catalog.count(*)::integer,
         pg_catalog.count(*) filter (where elem->>'grant_scope' = 'TABLE')::integer,
         pg_catalog.count(*) filter (where elem->>'grant_scope' = 'COLUMN')::integer
  into v_revoked_manifest, v_revoked_acl_count, v_revoked_tbl_acl_count, v_revoked_col_acl_count
  from revoked_rows;

  v_revoked_manifest_md5 := pg_catalog.md5(v_revoked_manifest::text);

  raise notice 'SEC1B3A_OK: Executed % table REVOKE statement(s) and % column REFERENCES REVOKE statement(s); actually revoked % ACL entry/entries (% table, % column) across 49 audited tables; manifest_md5=%.',
    v_revoked_stmts,
    v_revoked_col_stmts,
    v_revoked_acl_count,
    v_revoked_tbl_acl_count,
    v_revoked_col_acl_count,
    v_revoked_manifest_md5;
end
$wm_sec1b3a$;
