-- Location awareness (WordPress snippet 131): places geocoded in the background so jobs can be matched to a visitor's
-- area (WordPress option tcgeo_places / tcgeo_queue). Events and listings already carry coordinates. Additive only.
create table if not exists geo_places (
  key        text primary key,            -- lower-cased "city, region, country"
  lat        double precision,            -- null = looked up, nothing found
  lon        double precision,
  looked_at  timestamptz,                 -- null = still queued
  created_at timestamptz not null default now()
);
create index if not exists geo_places_queue on geo_places (created_at) where looked_at is null;
