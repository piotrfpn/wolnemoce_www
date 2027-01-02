-- BI.1C — EXECUTABLE ROLLBACK SQL
-- Removes ONLY the BI.1C RPCs and referral_prompt_dismissed_at column.
-- Preserves any saved referral_source declarations and all existing triggers/grants.

BEGIN;

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';

DROP FUNCTION IF EXISTS public.submit_my_referral_source(text, text);
DROP FUNCTION IF EXISTS public.get_my_referral_prompt_status();

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS referral_prompt_dismissed_at;

COMMIT;
