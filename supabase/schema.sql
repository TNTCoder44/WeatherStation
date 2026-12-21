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
  -- Canonical window state: true means the reed switch detects its magnet (closed).
  window1_closed boolean not null default false,
  window2_closed boolean not null default false,
  window3_closed boolean not null default false,
  window4_closed boolean not null default false,
  sender1_online boolean not null default false,
  sender2_online boolean not null default false,
  room_climate_valid boolean not null default false,
  room_temperature double precision,
  room_humidity double precision,
  humidity_comparison_valid boolean not null default false,
  indoor_absolute_humidity double precision,
  outdoor_absolute_humidity double precision,
  indoor_outdoor_humidity_difference double precision,
  ventilation_code text not null default 'evaluating',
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
  add column if not exists window1_closed boolean not null default false,
  add column if not exists window2_closed boolean not null default false,
  add column if not exists window3_closed boolean not null default false,
  add column if not exists window4_closed boolean not null default false,
  add column if not exists sender1_online boolean not null default false,
  add column if not exists sender2_online boolean not null default false,
  add column if not exists room_climate_valid boolean not null default false,
  add column if not exists room_temperature double precision,
  add column if not exists room_humidity double precision,
  add column if not exists humidity_comparison_valid boolean not null default false,
  add column if not exists indoor_absolute_humidity double precision,
  add column if not exists outdoor_absolute_humidity double precision,
  add column if not exists indoor_outdoor_humidity_difference double precision,
  add column if not exists ventilation_code text not null default 'evaluating',
  add column if not exists ventilation_recommendation text not null default 'Warte auf erste Messung';

update public.station_status
set window1_closed = sensor1_detected,
    window2_closed = sensor2_detected,
    window3_closed = sensor3_detected,
    window4_closed = sensor4_detected;

comment on column public.station_status.indoor_outdoor_humidity_difference
  is 'Indoor minus outdoor absolute humidity in g/m3; positive means indoor air is wetter.';

create index if not exists station_status_device_created_idx
  on public.station_status (device_id, created_at desc);
create index if not exists station_status_created_at_idx
  on public.station_status (created_at);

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

create extension if not exists pg_cron;

-- Delete expired rows every 10 minutes, but always retain the newest 100 rows.
do $$
declare
  existing_job_id bigint;
begin
  for existing_job_id in
    select jobid
    from cron.job
    where jobname = 'station-status-retention'
  loop
    perform cron.unschedule(existing_job_id);
  end loop;

  perform cron.schedule(
    'station-status-retention',
    '*/10 * * * *',
    $job$with rows_to_keep as (
           select id
           from public.station_status
           order by created_at desc, id desc
           limit 100
         ),
         expired_rows as (
           select id
           from public.station_status
           where created_at < now() - interval '24 hours'
             and id not in (select id from rows_to_keep)
         )
         delete from public.station_status as status
         using expired_rows
         where status.id = expired_rows.id$job$
  );
end
$$;
