create table if not exists public.station_status (
  id bigint generated always as identity primary key,
  device_id text not null,
  sensor1_detected boolean not null,
  sensor2_detected boolean not null,
  sensor1_count bigint not null default 0 check (sensor1_count >= 0),
  sensor2_count bigint not null default 0 check (sensor2_count >= 0),
  sensor_online boolean not null default false,
  weather_valid boolean not null default false,
  temperature double precision,
  humidity double precision,
  wind_speed double precision,
  weather_code integer,
  weather_description text,
  created_at timestamptz not null default now()
);

create index if not exists station_status_device_created_idx
  on public.station_status (device_id, created_at desc);

alter table public.station_status enable row level security;

-- Öffentliche Webseite darf nur lesen. Kein anonymer Schreibzugriff.
drop policy if exists "public can read station status" on public.station_status;
create policy "public can read station status"
  on public.station_status
  for select
  to anon
  using (device_id = 'glarus-station');

-- Leseberechtigung fuer die Webseite; RLS-Policy begrenzt die Zeilen.
grant select on public.station_status to anon;
