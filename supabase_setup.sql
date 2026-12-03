-- این کد را یک بار در بخش SQL Editor پنل Supabase خود Paste و Run کنید:

create table if not exists public.planner_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0
);

alter table public.planner_state enable row level security;

create policy "Users can read own planner state"
  on public.planner_state for select
  using (auth.uid() = user_id);

create policy "Users can insert own planner state"
  on public.planner_state for insert
  with check (auth.uid() = user_id);

create policy "Users can update own planner state"
  on public.planner_state for update
  using (auth.uid() = user_id);
