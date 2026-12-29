-- supabase/migrations/00044_page_visits_analytics.sql
-- Lightweight first-party page visit & logged-in company activity tracking (90-day retention)

create table if not exists public.page_visits (
  id bigint generated always as identity primary key,
  visited_at timestamptz not null default now(),
  session_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  path text not null,
  locale text,
  country text,
  device_type text,
  referrer_host text,
  utm_source text,
  utm_campaign text
);

create index if not exists idx_page_visits_visited_at
  on public.page_visits (visited_at desc);

create index if not exists idx_page_visits_user_visited
  on public.page_visits (user_id, visited_at desc)
  where user_id is not null;

create index if not exists idx_page_visits_path_visited
  on public.page_visits (path, visited_at desc);

alter table public.page_visits enable row level security;

-- No direct public/authenticated access: read & write strictly via server-side admin client.

create or replace function public.prune_old_page_visits(p_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted integer := 0;
begin
  delete from public.page_visits
  where visited_at < now() - make_interval(days => greatest(p_days, 7));

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.prune_old_page_visits(integer) from public, anon, authenticated;
grant execute on function public.prune_old_page_visits(integer) to service_role;
