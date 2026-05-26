-- Safe to re-run: uses IF NOT EXISTS and DROP POLICY IF EXISTS

-- Seasons table (single row, tracks current week)
create table if not exists seasons (
  id uuid primary key default gen_random_uuid(),
  current_week int default 1,
  created_at timestamptz default now()
);

-- Weeks table (one row per week per season)
create table if not exists weeks (
  id uuid primary key default gen_random_uuid(),
  season_id uuid references seasons(id) on delete cascade,
  week_number int not null,
  draft_order text[] not null,
  draft_complete boolean default false,
  pick_idx int default 0,
  created_at timestamptz default now(),
  unique(season_id, week_number)
);

-- Picks table (one row per draft pick)
create table if not exists picks (
  id uuid primary key default gen_random_uuid(),
  week_id uuid references weeks(id) on delete cascade,
  bdm_name text not null,
  rep_name text not null,
  pick_order int not null,
  created_at timestamptz default now()
);

-- Scores table (one row per rep per week)
create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  week_id uuid references weeks(id) on delete cascade,
  rep_name text not null,
  tool text default 'outreach',
  calls int default 0,
  meetings int default 0,
  opp_a int default 0,
  opp_b_high int default 0,
  opp_b_low int default 0,
  msas int default 0,
  updated_at timestamptz default now(),
  unique(week_id, rep_name)
);

-- CSV column mappings (saved so users don't re-map every week)
create table if not exists csv_mappings (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  field_mappings jsonb not null,
  updated_at timestamptz default now(),
  unique(source)
);

-- Enable Row Level Security
alter table seasons enable row level security;
alter table weeks enable row level security;
alter table picks enable row level security;
alter table scores enable row level security;
alter table csv_mappings enable row level security;

-- Drop existing policies before recreating (safe to re-run)
drop policy if exists "allow all" on seasons;
drop policy if exists "allow all" on weeks;
drop policy if exists "allow all" on picks;
drop policy if exists "allow all" on scores;
drop policy if exists "allow all" on csv_mappings;

create policy "allow all" on seasons for all using (true) with check (true);
create policy "allow all" on weeks for all using (true) with check (true);
create policy "allow all" on picks for all using (true) with check (true);
create policy "allow all" on scores for all using (true) with check (true);
create policy "allow all" on csv_mappings for all using (true) with check (true);

-- Seed initial season if none exists
insert into seasons (id)
select gen_random_uuid()
where not exists (select 1 from seasons);
