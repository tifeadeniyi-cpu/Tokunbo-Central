-- Write for Tokunbo: authors, member profiles (headline, bio, links, featured work), member-written stories,
-- daily reads and the discussion topic behind each article. Copied once from WordPress (staging.wp_raw).
-- Additive only. Rollback: drop the tables below and `alter table posts drop column author_user_id`.

alter table posts add column if not exists author_user_id text references "user"(id) on delete set null;
create index if not exists posts_author_user on posts (author_user_id) where author_user_id is not null;

-- One row per member who has a public profile: the slug of /author/{slug}/, and what they show readers.
create table if not exists member_profiles (
  user_id    text primary key references "user"(id) on delete cascade,
  slug       text unique not null,
  headline   text not null default '',
  bio        text not null default '',
  social     jsonb not null default '{}',   -- platform key => https link
  media      jsonb not null default '[]',   -- up to 3 {url, title}
  updated_at timestamptz not null default now()
);

-- Members who joined the author team. Staff (administrator/editor) count as trusted authors without a row.
create table if not exists authors (
  user_id    text primary key references "user"(id) on delete cascade,
  status     text not null default 'active' check (status in ('active', 'trusted', 'paused')),
  topics     int[] not null default '{}',   -- category wp_ids
  ideas      jsonb not null default '[]',   -- saved ideas [{id, title, note, at}]
  since      timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Real reads: once per visitor per story per day (counted by /wp-json/tc/v1/read/).
create table if not exists post_views (
  post_wp_id bigint primary key,
  total      int not null default 0
);
create table if not exists post_views_daily (
  post_wp_id bigint not null,
  day        date not null,
  views      int not null default 0,
  primary key (post_wp_id, day)
);
create index if not exists post_views_daily_day on post_views_daily (day);

-- The "Comments & Discussion" conversation under an article lives in the forum.
create table if not exists article_topics (
  post_wp_id bigint primary key,
  topic_id   bigint not null
);

-- ---------- copy from WordPress ----------
with um as (
  select (data->>'user_id')::int wp, data->>'meta_key' k, data->>'meta_value' v from staging.wp_raw where kind = 'tbl:usermeta'
    and data->>'meta_key' in ('tcwr_headline', 'tcwr_social', 'tcwr_media', 'description')
), fp as (
  select (data->>'userid')::int wp, data->>'about' about from staging.wp_raw where kind = 'tbl:wpforo_profiles'
), wu as (
  select (data->>'ID')::int wp, data->>'user_nicename' nn, data->>'user_url' url from staging.wp_raw where kind = 'tbl:users'
)
insert into member_profiles (user_id, slug, headline, bio, social, media)
select u.id, wu.nn,
  coalesce((select left(v, 120) from um where um.wp = wu.wp and k = 'tcwr_headline'), ''),
  left(trim(regexp_replace(coalesce(nullif(trim((select v from um where um.wp = wu.wp and k = 'description')), ''), (select about from fp where fp.wp = wu.wp), ''), '<[^>]*>', '', 'g')), 1200),
  coalesce((select jsonb_object_agg(m[1], m[2]) from um, regexp_matches(um.v, 's:\d+:"([a-z_]+)";s:\d+:"(https?://[^"]+)";', 'g') m where um.wp = wu.wp and k = 'tcwr_social'),
    case when coalesce(wu.url, '') ~ '^https?://' then jsonb_build_object('website', wu.url) else '{}'::jsonb end),
  coalesce((select jsonb_agg(jsonb_build_object('url', m[1], 'title', m[2])) from um, regexp_matches(um.v, 's:3:"url";s:\d+:"(https?://[^"]+)";s:5:"title";s:\d+:"([^"]*)";', 'g') m where um.wp = wu.wp and k = 'tcwr_media'), '[]'::jsonb)
from wu join "user" u on u."wpUserId" = wu.wp
on conflict (user_id) do nothing;

insert into post_views (post_wp_id, total)
select (data->>'post_id')::bigint, max(nullif(data->>'meta_value', '')::int)
from staging.wp_raw where kind = 'tbl:postmeta' and data->>'meta_key' = 'tc_views' and data->>'meta_value' ~ '^\d+$'
group by 1
on conflict (post_wp_id) do update set total = greatest(post_views.total, excluded.total);

insert into post_views_daily (post_wp_id, day, views)
select (data->>'post_id')::bigint, (data->>'day')::date, (data->>'views')::int
from staging.wp_raw where kind = 'tbl:tc_author_daily'
on conflict (post_wp_id, day) do update set views = greatest(post_views_daily.views, excluded.views);

insert into article_topics (post_wp_id, topic_id)
select (data->>'post_id')::bigint, (data->>'meta_value')::bigint
from staging.wp_raw where kind = 'tbl:postmeta' and data->>'meta_key' = 'tc_dz_topic' and data->>'meta_value' ~ '^\d+$'
on conflict (post_wp_id) do nothing;
