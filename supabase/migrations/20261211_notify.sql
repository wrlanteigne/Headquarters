-- Project William, Phase A3 (v142): phone reminders by Web Push.
-- Approved by William on Dec 11, 2026. Owner-only RLS on every table. Keys live in Supabase Vault, never in this repo:
-- the notify function creates its own VAPID key pair on first run, and the cron secret is generated here, in the database.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.push_subs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  device text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz,
  last_error text,
  last_error_at timestamptz,
  fails integer not null default 0
);
create table if not exists public.notify_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ref text not null,                 -- one per reminder: "2026-12-12:study:study1", so a reminder is never queued twice
  kind text not null check (kind in ('morning','study','workout','meals','shift','bedtime','checkin','followup','weekly','test')),
  send_at timestamptz not null,
  title text not null check (length(title) <= 80),
  body text check (length(body) <= 160),
  url text,
  meta jsonb not null default '{}'::jsonb,  -- {date, check: approved|debrief|area, area}: checked again at send time
  status text not null default 'queued' check (status in ('queued','sent','skipped','expired')),
  reason text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index if not exists notify_queue_due on public.notify_queue (send_at) where status = 'queued';
create table if not exists public.notify_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  runs integer not null default 0,
  sent integer not null default 0,
  skipped integer not null default 0,
  primary key (user_id, day)
);
alter table public.push_subs enable row level security;
alter table public.notify_queue enable row level security;
alter table public.notify_log enable row level security;
create policy "own rows" on public.push_subs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.notify_queue for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: select" on public.notify_log for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.push_subs, public.notify_queue, public.notify_log from anon;

-- Keys and the cron secret, through functions only the server role can call
create or replace function public.notify_secret(n text) returns text language sql security definer set search_path = '' as
  $$ select decrypted_secret from vault.decrypted_secrets where name = n limit 1 $$;
create or replace function public.notify_secret_set(n text, v text) returns void language plpgsql security definer set search_path = '' as
  $$ begin if exists (select 1 from vault.secrets where name = n) then raise exception 'exists'; end if; perform vault.create_secret(v, n); end $$;
revoke all on function public.notify_secret(text), public.notify_secret_set(text, text) from public, anon, authenticated;
grant execute on function public.notify_secret(text), public.notify_secret_set(text, text) to service_role;
-- The public half of the key is meant to be public: the phone needs it to subscribe
create or replace function public.notify_public_key() returns text language sql security definer set search_path = '' as
  $$ select decrypted_secret from vault.decrypted_secrets where name = 'hq_vapid_public' limit 1 $$;
revoke all on function public.notify_public_key() from public, anon;
grant execute on function public.notify_public_key() to authenticated;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'notify_cron_secret')
  where not exists (select 1 from vault.secrets where name = 'notify_cron_secret');

-- A shift added, moved or removed: drop the queued reminders of the days it touches (HQ queues new ones when opened)
-- and queue one notice two minutes later. If HQ is open when the change is made, HQ cancels that notice.
create or replace function public.notify_shift_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; d date; label text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if r.extra is not null then return null; end if;
  for d in select distinct x from unnest(array[
      case when tg_op <> 'INSERT' then old.date end, case when tg_op <> 'DELETE' then new.date end,
      case when tg_op <> 'INSERT' then old.date + 1 end, case when tg_op <> 'DELETE' then new.date + 1 end]) x where x is not null loop
    delete from public.notify_queue q where q.user_id = r.user_id and q.status = 'queued'
      and q.kind in ('morning','study','workout','meals','bedtime','checkin') and q.ref like d::text || ':%';
  end loop;
  label := to_char(r.date, 'Dy Mon FMDD') || coalesce(' · ' || r.start_time || '–' || r.end_time, '');
  insert into public.notify_queue (user_id, ref, kind, send_at, title, body, url, meta)
  values (r.user_id, 'shift:' || r.date || ':' || extract(epoch from now())::bigint, 'shift', now() + interval '2 minutes',
    case tg_op when 'INSERT' then 'New shift: ' when 'DELETE' then 'Shift removed: ' else 'Shift changed: ' end || label,
    'Open HQ to see the re-planned day.', './?tab=today', jsonb_build_object('date', r.date, 'check', 'unseen'))
  on conflict (user_id, ref) do nothing;
  return null;
end $$;
drop trigger if exists shifts_notify on public.shifts;
create trigger shifts_notify after insert or update or delete on public.shifts for each row execute function public.notify_shift_change();

-- Every 2 minutes the database calls the notify function with the secret (about 21,600 calls a month; the free plan includes 500,000)
select cron.unschedule('hq-notify') where exists (select 1 from cron.job where jobname = 'hq-notify');
select cron.schedule('hq-notify', '*/2 * * * *', $c$
  select net.http_post(
    url := 'https://gwjpyqimqnubyjyrgonx.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', public.notify_secret('notify_cron_secret')),
    body := '{"run":true}'::jsonb,
    timeout_milliseconds := 20000)
$c$);
