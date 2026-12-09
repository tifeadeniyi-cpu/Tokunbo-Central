-- FX Today (/fx-today/): daily reference rates against USD, a year of history (WordPress option tcfx_hist, which was
-- not copied, so the hourly cron /api/cron/fx/ refills it from the same free API). Additive; safe to re-run.
create table if not exists fx_rates (
  day        date primary key,
  r          jsonb not null,
  fetched_at timestamptz not null default now()
);
create table if not exists fx_tried (day date primary key);
