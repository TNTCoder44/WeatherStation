create table if not exists public.station_status (
  id bigint generated always as identity primary key,
  device_id text not null,
  sensor1_detected boolean not null,
  sensor2_detected boolean not null,
  sensor1_count bigint not null default 0 check (sensor1_count >= 0),
  sensor2_count bigint not null default 0 check (sensor2_count >= 0),
  sensor_online boolean not null default false,
  sensor3_detected boolean not null default false,
  sensor4_detected boolean not null default false,
  sensor3_count bigint not null default 0 check (sensor3_count >= 0),
  sensor4_count bigint not null default 0 check (sensor4_count >= 0),
  sender1_online boolean not null default false,
  sender2_online boolean not null default false,
  room_climate_valid boolean not null default false,
  room_temperature double precision,
  room_humidity double precision,
  ventilation_recommendation text not null default 'Warte auf erste Messung',
  weather_valid boolean not null default false,
  temperature double precision,
  humidity double precision,
  wind_speed double precision,
  weather_code integer,
  weather_description text,
  created_at timestamptz not null default now()
);

alter table public.station_status
  add column if not exists sensor3_detected boolean not null default false,
  add column if not exists sensor4_detected boolean not null default false,
  add column if not exists sensor3_count bigint not null default 0 check (sensor3_count >= 0),
  add column if not exists sensor4_count bigint not null default 0 check (sensor4_count >= 0),
  add column if not exists sender1_online boolean not null default false,
  add column if not exists sender2_online boolean not null default false,
  add column if not exists room_climate_valid boolean not null default false,
  add column if not exists room_temperature double precision,
  add column if not exists room_humidity double precision,
  add column if not exists ventilation_recommendation text not null default 'Warte auf erste Messung';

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
grant insert on public.station_status to service_role;
