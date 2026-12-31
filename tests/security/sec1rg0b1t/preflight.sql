-- =============================================================================
-- WolneMoce — SEC.1RG.0B.1T: Preflight / Metadata Inspection (READ ONLY)
-- =============================================================================
-- Includes independent review fixes:
--   - P2 captures full definitions of all policies (incl. preserved admin/owner)
--   - P7 uses ORDER BY p.oid::regprocedure::text (not alias signature::text)
--   - P10 inspects pg_default_acl
-- =============================================================================

-- P1. Table identity, owner, RLS flags
SELECT n.nspname, c.relname, c.relkind, c.relowner::regrole AS owner_role,
       c.relrowsecurity, c.relforcerowsecurity
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'service_requests';

-- P2. Full RLS policy definitions on public.service_requests
SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'service_requests'
ORDER BY policyname;

-- P3. Effective table-level privileges for anon, authenticated, service_role
SELECT r.rolname,
       r.rolbypassrls,
       has_table_privilege(r.rolname, 'public.service_requests', 'SELECT') AS tbl_select,
       has_table_privilege(r.rolname, 'public.service_requests', 'INSERT') AS tbl_insert,
       has_table_privilege(r.rolname, 'public.service_requests', 'UPDATE') AS tbl_update,
       has_table_privilege(r.rolname, 'public.service_requests', 'DELETE') AS tbl_delete,
       has_any_column_privilege(r.rolname, 'public.service_requests', 'INSERT') AS any_col_insert
FROM pg_catalog.pg_roles r
WHERE r.rolname IN ('anon', 'authenticated', 'service_role')
ORDER BY r.rolname;

-- P4. Effective column-level INSERT privileges, nullability, and defaults
SELECT a.attnum, a.attname,
       NOT a.attnotnull AS is_nullable,
       pg_catalog.pg_get_expr(d.adbin, d.adrelid) AS column_default,
       has_column_privilege('anon', 'public.service_requests', a.attname, 'INSERT') AS anon_col_insert,
       has_column_privilege('authenticated', 'public.service_requests', a.attname, 'INSERT') AS auth_col_insert,
       has_column_privilege('service_role', 'public.service_requests', a.attname, 'INSERT') AS svc_col_insert
FROM pg_catalog.pg_attribute a
LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE a.attrelid = 'public.service_requests'::regclass
  AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY a.attnum;

-- P5. Raw ACL entries (including PUBLIC grantee=0, grantors, grant options)
SELECT 'TABLE' AS scope, NULL::text AS column_name,
       a.grantor::regrole::text AS grantor,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.privilege_type, a.is_grantable
FROM pg_catalog.pg_class c
CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) AS a
WHERE c.oid = 'public.service_requests'::regclass
UNION ALL
SELECT 'COLUMN' AS scope, att.attname AS column_name,
       a.grantor::regrole::text AS grantor,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END AS grantee,
       a.privilege_type, a.is_grantable
FROM pg_catalog.pg_attribute att
CROSS JOIN LATERAL pg_catalog.aclexplode(att.attacl) AS a
WHERE att.attrelid = 'public.service_requests'::regclass
  AND att.attnum > 0 AND NOT att.attisdropped
ORDER BY scope, column_name NULLS FIRST, grantor, grantee, privilege_type;

-- P6. Role memberships reachable by anon / authenticated
WITH RECURSIVE role_tree AS (
  SELECT r.oid AS root_oid, r.rolname AS root_role, m.roleid AS parent_oid,
         m.inherit_option, m.set_option, 1 AS depth
  FROM pg_catalog.pg_roles r
  JOIN pg_catalog.pg_auth_members m ON m.member = r.oid
  WHERE r.rolname IN ('anon', 'authenticated')
  UNION ALL
  SELECT rt.root_oid, rt.root_role, m.roleid AS parent_oid,
         (rt.inherit_option AND m.inherit_option), m.set_option, rt.depth + 1
  FROM role_tree rt
  JOIN pg_catalog.pg_auth_members m ON m.member = rt.parent_oid
  WHERE rt.depth < 10
)
SELECT rt.root_role, pr.rolname AS ancestor_role, rt.inherit_option, rt.set_option, rt.depth,
       has_table_privilege(pr.oid, 'public.service_requests', 'INSERT') AS ancestor_tbl_insert,
       has_any_column_privilege(pr.oid, 'public.service_requests', 'INSERT') AS ancestor_any_col_insert
FROM role_tree rt
JOIN pg_catalog.pg_roles pr ON pr.oid = rt.parent_oid
ORDER BY rt.root_role, rt.depth, pr.rolname;

-- P7. Helper function definitions & EXECUTE grants (fixed ORDER BY)
SELECT p.oid::regprocedure AS signature,
       p.proowner::regrole AS owner_role,
       p.prosecdef AS security_definer,
       p.provolatile,
       p.proconfig,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       pg_catalog.pg_get_functiondef(p.oid) AS definition
FROM pg_catalog.pg_proc p
WHERE p.oid IN (
  to_regprocedure('public.is_admin()'),
  to_regprocedure('public.user_owns_company(uuid)'),
  to_regprocedure('public.set_updated_at()')
)
ORDER BY p.oid::regprocedure::text;

-- P8. Triggers & constraints on public.service_requests
SELECT t.tgname, t.tgenabled, pg_catalog.pg_get_triggerdef(t.oid) AS trigger_def
FROM pg_catalog.pg_trigger t
WHERE t.tgrelid = 'public.service_requests'::regclass
  AND NOT t.tgisinternal
ORDER BY t.tgname;

SELECT con.conname, con.contype, pg_catalog.pg_get_constraintdef(con.oid) AS constraint_def
FROM pg_catalog.pg_constraint con
WHERE con.conrelid = 'public.service_requests'::regclass
ORDER BY con.conname;

-- P9. Aggregate row counts ONLY (zero content / zero PII)
SELECT
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE sr.company_id IS NULL) AS rows_with_null_company_id,
  COUNT(*) FILTER (
    WHERE sr.company_id IS NOT NULL
      AND (c.id IS NULL OR c.user_id IS DISTINCT FROM sr.user_id)
  ) AS rows_with_company_owner_mismatch
FROM public.service_requests sr
LEFT JOIN public.companies c ON c.id = sr.company_id;

SELECT sr.status, COUNT(*) AS row_count
FROM public.service_requests sr
GROUP BY sr.status
ORDER BY sr.status;

-- P10. DEFAULT PRIVILEGES snapshot
SELECT d.defaclrole::regrole::text AS role_name,
       n.nspname AS schema_name,
       d.defaclobjtype,
       d.defaclacl::text AS acl_text
FROM pg_catalog.pg_default_acl d
LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
ORDER BY role_name, schema_name NULLS FIRST, d.defaclobjtype;
