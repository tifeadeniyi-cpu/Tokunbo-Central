-- Public artist pages (/artists/, /artists/{slug}/, /artists/{slug}/book/) and the artist dashboard (/artist-dashboard/),
-- ported from WordPress snippets 166, 167 and 171. Profiles, claims and booking inquiries stay in the admin portal's
-- tables (db/180); this adds what the public pages need on top. Additive only.

-- What the artist's team edits from their dashboard that the portal profile has no column for.
create table if not exists artist_public (
  artist_id   bigint primary key references artist_profiles(id) on delete cascade,
  wp_id       bigint unique,                        -- the old WordPress tc_artist post
  tagline     text not null default '',
  quote       text not null default '',
  accepts_bookings boolean not null default true,
  fee_note    text not null default '',
  book_notes  text not null default '',
  social      jsonb not null default '{}',          -- instagram, tiktok, x, facebook, youtube, website (overrides the feed)
  gallery     text[] not null default '{}',         -- photo URLs, up to 8
  showcase    jsonb not null default '[]',          -- up to 8 songs/videos picked by the artist
  verified_via text not null default '',
  updated_at  timestamptz not null default now()
);

-- Booking requests from the public form are portal inquiries with the full form attached.
alter table artist_inquiries add column if not exists details jsonb not null default '{}';
alter table artist_inquiries add column if not exists token text;
alter table artist_inquiries add column if not exists reply text not null default '';
alter table artist_inquiries add column if not exists counter_offer text not null default '';
alter table artist_inquiries add column if not exists history jsonb not null default '[]';
alter table artist_inquiries add column if not exists source text not null default 'admin';
create unique index if not exists artist_inquiries_token on artist_inquiries (token) where token is not null;

-- Automatic claim checks (code on the official YouTube channel or website, or a link sent to an address at the website).
create table if not exists artist_claim_checks (
  claim_id    bigint primary key references artist_claims(id) on delete cascade,
  method      text not null check (method in ('youtube','site_code','site_email','manual')),
  code        text not null default '',
  secret_hash text not null,
  site_email  text not null default '',
  details     jsonb not null default '{}',          -- name, role, phone, proof link, message as entered
  created_at  timestamptz not null default now()
);

-- Carry over what WordPress had on its artist posts (re-run before cutover; only fills empty values).
with a as (
  select (p.data->>'ID')::bigint wp_id, p.data->>'post_content' bio,
    (select m.data->>'meta_value' from staging.wp_raw m where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = 'tc_key' limit 1) k,
    (select m.data->>'meta_value' from staging.wp_raw m where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = 'tc_tagline' limit 1) tagline,
    (select m.data->>'meta_value' from staging.wp_raw m where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = 'tc_base' limit 1) base,
    (select md.source_url from staging.wp_raw m join media md on md.wp_id = (m.data->>'meta_value')::bigint
      where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = '_thumbnail_id' limit 1) photo
  from staging.wp_raw p where p.kind = 'tbl:posts' and p.data->>'post_type' = 'tc_artist' and p.data->>'post_status' = 'publish'
), m as (select a.*, ap.id artist_id from a join artist_profiles ap on ap.music_name = a.k or (ap.music_name is null and ap.name = a.k))
insert into artist_public (artist_id, wp_id, tagline)
select distinct on (artist_id) artist_id, wp_id, coalesce(tagline, '') from m order by artist_id, (coalesce(tagline, '') = ''), wp_id
on conflict (artist_id) do update set wp_id = coalesce(artist_public.wp_id, excluded.wp_id),
  tagline = case when artist_public.tagline = '' then excluded.tagline else artist_public.tagline end;

with a as (
  select p.data->>'post_content' bio,
    (select m.data->>'meta_value' from staging.wp_raw m where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = 'tc_key' limit 1) k,
    (select m.data->>'meta_value' from staging.wp_raw m where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = 'tc_base' limit 1) base,
    (select md.source_url from staging.wp_raw m join media md on md.wp_id = (m.data->>'meta_value')::bigint
      where m.kind = 'tbl:postmeta' and (m.data->>'post_id')::bigint = (p.data->>'ID')::bigint and m.data->>'meta_key' = '_thumbnail_id' limit 1) photo
  from staging.wp_raw p where p.kind = 'tbl:posts' and p.data->>'post_type' = 'tc_artist' and p.data->>'post_status' = 'publish'
)
update artist_profiles ap set
  bio = case when ap.bio = '' then coalesce(a.bio, '') else ap.bio end,
  base_label = case when ap.base_label = '' then coalesce(a.base, '') else ap.base_label end,
  portrait_url = case when a.photo is not null and ap.version = 1 then a.photo else ap.portrait_url end
from a where (ap.music_name = a.k or (ap.music_name is null and ap.name = a.k))
  and (coalesce(a.bio, '') <> '' or coalesce(a.base, '') <> '' or a.photo is not null);
