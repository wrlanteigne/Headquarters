-- Project William, Phase B (v144): training log. One row per session (strength, cardio or mobility). Owner-only.
create table if not exists public.workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('strength', 'cardio', 'mobility')),
  step text,                               -- program session, e.g. "Upper A"
  exercises jsonb not null default '[]'::jsonb,  -- [{name, sets: [{lb, reps}]}]
  minutes integer check (minutes between 0 and 600),
  km numeric(5,2) check (km between 0 and 200),
  feel smallint check (feel between 1 and 5),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists workouts_user_date on public.workouts (user_id, date);
alter table public.workouts enable row level security;
create policy "own rows: select" on public.workouts for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.workouts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: update" on public.workouts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: delete" on public.workouts for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.workouts from anon;
