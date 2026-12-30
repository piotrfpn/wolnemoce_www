-- supabase/migrations/00043_admin_push_subscriptions.sql
-- Web Push (VAPID) subscriptions for admin mobile/desktop notifications

create table if not exists public.admin_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admin_push_subscriptions_user_id
  on public.admin_push_subscriptions (user_id);

alter table public.admin_push_subscriptions enable row level security;

drop policy if exists "Admins can view own push subscriptions" on public.admin_push_subscriptions;
create policy "Admins can view own push subscriptions"
  on public.admin_push_subscriptions
  for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "Admins can insert own push subscriptions" on public.admin_push_subscriptions;
create policy "Admins can insert own push subscriptions"
  on public.admin_push_subscriptions
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "Admins can update own push subscriptions" on public.admin_push_subscriptions;
create policy "Admins can update own push subscriptions"
  on public.admin_push_subscriptions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Admins can delete own push subscriptions" on public.admin_push_subscriptions;
create policy "Admins can delete own push subscriptions"
  on public.admin_push_subscriptions
  for delete
  to authenticated
  using (auth.uid() = user_id);
