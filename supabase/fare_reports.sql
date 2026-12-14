-- Real fares riders report from the Uber and Lyft apps.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.fare_reports (
  id bigint generated always as identity primary key,
  service_id text not null check (service_id in ('uberx', 'uberxl', 'lyft', 'lyft-xl')),
  quoted_price numeric(7, 2) not null check (quoted_price between 3 and 500),
  estimated_price numeric(7, 2) not null,
  distance_km numeric(6, 2) not null check (distance_km between 0 and 300),
  duration_min integer not null check (duration_min between 0 and 600),
  pickup_lat numeric(5, 2) not null,
  pickup_lng numeric(6, 2) not null,
  dropoff_lat numeric(5, 2) not null,
  dropoff_lng numeric(6, 2) not null,
  reported_at timestamptz not null,
  received_at timestamptz not null default now()
);

-- The app's public key may only add reports. Nobody can read, change or
-- delete them through it; read them in the dashboard or with the service key.
alter table public.fare_reports enable row level security;

-- Newer Supabase projects don't grant table access to the public key
-- automatically, so allow adding rows explicitly (and nothing else).
grant insert on public.fare_reports to anon;

drop policy if exists "Anyone can add a fare report" on public.fare_reports;
create policy "Anyone can add a fare report"
  on public.fare_reports
  for insert
  to anon
  with check (true);
