-- PREPARED, NOT APPLIED. Phone notifications for Project William (Phase A3). Apply only after William's yes.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_subs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now()
);
create table if not exists public.notify_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  send_at timestamptz not null,
  kind text not null check (kind in ('morning', 'study', 'checkin', 'bedtime', 'followup', 'shift')),
  title text not null check (length(title) <= 60),
  body text check (length(body) <= 120),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notify_queue_due on public.notify_queue (send_at) where sent_at is null;
alter table public.push_subs enable row level security;
alter table public.notify_queue enable row level security;
create policy "own rows" on public.push_subs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.notify_queue for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.push_subs, public.notify_queue from anon;

-- Every 5 minutes, call the function with a shared secret (kept in Vault, never in the repo)
select cron.schedule('hq-notify', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://gwjpyqimqnubyjyrgonx.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cron_secret')),
    body := '{}'::jsonb)
$$);
