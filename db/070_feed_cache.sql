-- Cached results of the live feeds (markets, news, fashion, music) that WordPress kept in options and transients.
create table if not exists feed_cache (key text primary key, data jsonb not null, updated_at timestamptz not null default now());
-- Music artists shown on /music/. Filled automatically from the old WordPress snippet on first use (src/lib/feeds/music.ts).
create table if not exists music_artists (name text primary key, sort int not null, data jsonb not null, added_at timestamptz not null default now());
