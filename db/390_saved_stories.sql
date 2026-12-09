-- Stories a member saved with the Save button on an article (was user meta tc_saved on WordPress). Additive and re-runnable.
create table if not exists saved_stories (
  user_id    text not null references "user"(id) on delete cascade,
  post_wp_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (user_id, post_wp_id)
);
create index if not exists saved_stories_user on saved_stories (user_id, created_at desc);

-- tc_saved is a PHP-serialized list of post ids, newest first.
insert into saved_stories (user_id, post_wp_id, created_at)
select u.id, m[1]::bigint, now() - (ord || ' seconds')::interval
from staging.wp_raw r
join "user" u on u."wpUserId" = (r.data->>'user_id')::bigint
cross join lateral regexp_matches(r.data->>'meta_value', 'i:\d+;i:(\d+);', 'g') with ordinality as x(m, ord)
where r.kind = 'tbl:usermeta' and r.data->>'meta_key' = 'tc_saved'
on conflict do nothing;
