-- Recommend / "Not for me" votes and member reviews for directory listings.
create table if not exists listing_votes (
  user_id       text not null references "user" ("id") on delete cascade,
  listing_wp_id bigint not null,
  vote          smallint not null check (vote in (1, -1)),
  created_at    timestamptz not null default now(),
  primary key (user_id, listing_wp_id)
);
create index if not exists listing_votes_listing on listing_votes (listing_wp_id);

create table if not exists listing_reviews (
  id            bigserial primary key,
  listing_wp_id bigint not null,
  user_id       text not null references "user" ("id") on delete cascade,
  rating        smallint not null check (rating between 1 and 5),
  body          text not null default '',
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at    timestamptz not null default now(),
  unique (listing_wp_id, user_id)
);
create index if not exists listing_reviews_listing on listing_reviews (listing_wp_id, status);

-- Votes members already made on WordPress (usermeta tc_recommended / tc_disliked hold PHP arrays of listing ids).
insert into listing_votes (user_id, listing_wp_id, vote)
select 'wp_' || (m.data->>'user_id'), (x[1])::bigint, case when m.data->>'meta_key' = 'tc_recommended' then 1 else -1 end
from staging.wp_raw m, regexp_matches(m.data->>'meta_value', 'i:\d+;i:(\d+);', 'g') x
where m.kind = 'tbl:usermeta' and m.data->>'meta_key' in ('tc_recommended', 'tc_disliked')
  and exists (select 1 from "user" u where u.id = 'wp_' || (m.data->>'user_id'))
on conflict (user_id, listing_wp_id) do nothing;
