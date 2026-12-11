-- Project William, Phase A1 (v141): one row per day for the day's commitments, the check-in and a few morning numbers.
-- Only the owner's login can read or write their rows. Nothing here is private-area data (that will be encrypted in the browser).
create table if not exists public.day_log (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  mode text,                         -- plan kind that day: off, late, shiftAM, shiftPM, shift
  commitments jsonb not null default '[]'::jsonb,  -- [{id, area, text, at, status: null|done|partly|missed|moved|rest}]
  approved_at timestamptz,
  debrief_at timestamptz,
  energy smallint check (energy between 1 and 5),
  blockers text[],
  note text,
  hard_day boolean not null default false,
  hard_reason text,
  return_reason text,
  return_at timestamptz,
  bed text,                          -- "HH:MM", the night before this date
  wake text,                         -- "HH:MM", this morning
  phone_out boolean,                 -- phone charged outside the bedroom that night
  screen_total_min integer check (screen_total_min between 0 and 1440),
  screen_social_min integer check (screen_social_min between 0 and 1440),
  weight_kg numeric(5,2) check (weight_kg between 30 and 200),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);
alter table public.day_log enable row level security;
create policy "own rows: select" on public.day_log for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.day_log for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: update" on public.day_log for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: delete" on public.day_log for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.day_log from anon;
