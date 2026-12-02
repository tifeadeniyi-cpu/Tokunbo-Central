-- Content tables for Tokunbo Central (phase 1: public content).
-- Every row keeps its WordPress id (wp_id) and original URL path so links never break.

create table if not exists media (
  id            bigserial primary key,
  wp_id         bigint unique not null,
  path          text not null,            -- original /wp-content/uploads/... path
  source_url    text not null,
  blob_url      text,                     -- filled when the file is copied to Blob storage
  mime_type     text,
  width         int,
  height        int,
  alt           text not null default '',
  caption_html  text not null default '',
  title         text not null default '',
  sizes         jsonb not null default '{}',
  attached_to   bigint,                   -- wp_id of the post/page
  uploaded_at   timestamptz,
  meta          jsonb not null default '{}'
);

create table if not exists terms (
  id           bigserial primary key,
  wp_id        bigint not null,
  taxonomy     text not null,             -- category | post_tag | tribe_events_cat
  slug         text not null,
  name         text not null,
  description  text not null default '',
  parent_wp_id bigint,
  unique (taxonomy, wp_id)
);

create table if not exists posts (
  id                 bigserial primary key,
  wp_id              bigint unique not null,
  slug               text not null,
  path               text unique not null,
  status             text not null,
  title              text not null,
  excerpt_html       text not null default '',
  content_html       text not null default '',
  content_raw        text not null default '',
  author_wp_id       bigint,
  featured_media_wp  bigint,
  published_at       timestamptz,
  modified_at        timestamptz,
  meta               jsonb not null default '{}'
);

create table if not exists post_terms (
  post_wp_id bigint not null,
  taxonomy   text not null,
  term_wp_id bigint not null,
  primary key (post_wp_id, taxonomy, term_wp_id)
);

create table if not exists pages (
  id                 bigserial primary key,
  wp_id              bigint unique not null,
  parent_wp_id       bigint,
  slug               text not null,
  path               text unique not null,
  status             text not null,
  title              text not null,
  content_html       text not null default '',
  content_raw        text not null default '',
  template           text not null default '',
  menu_order         int not null default 0,
  featured_media_wp  bigint,
  published_at       timestamptz,
  modified_at        timestamptz,
  meta               jsonb not null default '{}'
);

do $$ begin create type directory_kind as enum ('business','church','mosque'); exception when duplicate_object then null; end $$;

create table if not exists listings (
  id                 bigserial primary key,
  wp_id              bigint unique not null,  -- the WordPress page id
  directory          directory_kind not null,
  slug               text not null,
  path               text unique not null,
  status             text not null,
  name               text not null,
  category           text not null default '',
  country            text not null default '',
  state              text not null default '',
  city               text not null default '',
  lat                double precision,
  lon                double precision,
  phone              text not null default '',
  blurb              text not null default '',
  keywords           text not null default '',
  service_areas      text not null default '',
  licenses           text not null default '',
  tier               text not null default '',
  owner_wp_user      bigint,
  recommendations    int not null default 0,
  verified_at        text not null default '',
  featured_until     text not null default '',
  content_html       text not null default '',
  content_raw        text not null default '',
  featured_media_wp  bigint,
  published_at       timestamptz,
  modified_at        timestamptz,
  meta               jsonb not null default '{}'
);
create index if not exists listings_dir_country_city on listings (directory, country, city);
create index if not exists listings_category on listings (category);

create table if not exists venues (
  id        bigserial primary key,
  wp_id     bigint unique not null,
  name      text not null,
  slug      text not null default '',
  address   text not null default '',
  city      text not null default '',
  state     text not null default '',
  zip       text not null default '',
  country   text not null default '',
  lat       double precision,
  lon       double precision,
  website   text not null default '',
  phone     text not null default '',
  meta      jsonb not null default '{}'
);

create table if not exists events (
  id                 bigserial primary key,
  wp_id              bigint unique not null,
  slug               text not null,
  path               text unique not null,
  status             text not null,
  title              text not null,
  description_html   text not null default '',
  excerpt_html       text not null default '',
  starts_at          timestamptz,
  ends_at            timestamptz,
  start_local        text,                   -- venue-local clock time as WordPress shows it
  end_local          text,
  timezone           text,
  all_day            boolean not null default false,
  cost               text not null default '',
  website            text not null default '',
  venue_wp_id        bigint,
  image_url          text,
  featured_media_wp  bigint,
  category_wp_ids    bigint[] not null default '{}',
  published_at       timestamptz,
  modified_at        timestamptz,
  meta               jsonb not null default '{}'
);
create index if not exists events_starts_at on events (starts_at);

create table if not exists redirects (
  from_path  text primary key,
  to_path    text not null,
  status     int not null default 301,
  note       text not null default ''
);
