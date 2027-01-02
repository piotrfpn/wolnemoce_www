-- BI.1C — READ-ONLY PREFLIGHT
SELECT current_database() AS db_name, current_user AS db_user, pg_catalog.now() AS checked_at;

SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'profiles'
  AND column_name IN ('referral_source', 'referral_prompt_dismissed_at', 'attribution_finalized_at')
ORDER BY column_name;

SELECT
  col,
  has_column_privilege('anon', 'public.profiles', col, 'SELECT') AS anon_sel,
  has_column_privilege('anon', 'public.profiles', col, 'UPDATE') AS anon_upd,
  has_column_privilege('authenticated', 'public.profiles', col, 'SELECT') AS auth_sel,
  has_column_privilege('authenticated', 'public.profiles', col, 'UPDATE') AS auth_upd,
  has_column_privilege('service_role', 'public.profiles', col, 'SELECT') AS svc_sel,
  has_column_privilege('service_role', 'public.profiles', col, 'UPDATE') AS svc_upd
FROM unnest(ARRAY['referral_source', 'attribution_finalized_at']) AS col;

SELECT
  count(*) AS total_profiles,
  count(*) FILTER (WHERE referral_source IS NOT NULL) AS profiles_with_referral,
  count(*) FILTER (WHERE referral_source IS NULL) AS profiles_without_referral,
  count(*) FILTER (
    WHERE utm_source IS NOT NULL OR utm_medium IS NOT NULL OR utm_campaign IS NOT NULL
       OR utm_content IS NOT NULL OR utm_captured_at IS NOT NULL
  ) AS profiles_with_utm
FROM public.profiles;
