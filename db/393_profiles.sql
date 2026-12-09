-- Member profiles (/participant/{slug}/), follows and the members list (/community/participants/).
-- Additive. Safe to run again.

alter table member_profiles add column if not exists occupation text not null default '';
alter table member_profiles add column if not exists cover text not null default '';

-- One-way follows (WordPress used wpforo_follows, which is empty, so nothing to import).
create table if not exists member_follows (
  follower   text not null references "user"(id) on delete cascade,
  followee   text not null references "user"(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index if not exists member_follows_followee on member_follows (followee);

-- Occupation from the wpForo profile.
update member_profiles p set occupation = left(trim(f.data->>'occupation'), 100)
from staging.wp_raw f join "user" u on u."wpUserId" = (f.data->>'userid')::bigint
where f.kind = 'tbl:wpforo_profiles' and p.user_id = u.id and p.occupation = '' and coalesce(trim(f.data->>'occupation'), '') <> '';

-- Location from the wpForo profile where the member didn't give a city/country.
insert into member_settings (user_id, location)
select u.id, left(trim(f.data->>'location'), 60)
from staging.wp_raw f join "user" u on u."wpUserId" = (f.data->>'userid')::bigint
where f.kind = 'tbl:wpforo_profiles' and coalesce(trim(f.data->>'location'), '') <> ''
on conflict (user_id) do update set location = excluded.location where member_settings.location = '';

-- Profile photos: the uploaded photo, else the wpForo avatar, else the ProfilePress avatar. Stored as site paths.
update "user" u set image = x.img
from (
  select u2.id, regexp_replace(coalesce(
      (select nullif(m.data->>'meta_value', '') from staging.wp_raw m where m.kind = 'tbl:usermeta' and m.data->>'meta_key' = 'tcfp_avatar' and (m.data->>'user_id')::bigint = u2."wpUserId" and m.data->>'meta_value' like 'http%' limit 1),
      (select nullif(f.data->>'avatar', '') from staging.wp_raw f where f.kind = 'tbl:wpforo_profiles' and (f.data->>'userid')::bigint = u2."wpUserId" and f.data->>'avatar' like 'http%' limit 1),
      (select md.source_url from staging.wp_raw m join media md on md.wp_id = (m.data->>'meta_value')::bigint
         where m.kind = 'tbl:usermeta' and m.data->>'meta_key' = 'wp_user_avatar' and m.data->>'meta_value' ~ '^\d+$' and (m.data->>'user_id')::bigint = u2."wpUserId" limit 1)
    ), '^https?://(www\.)?tokunbocentral\.com', '') img
  from "user" u2 where u2."wpUserId" is not null
) x
where u.id = x.id and u.image is null and x.img is not null;
