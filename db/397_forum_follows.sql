-- Follow a Community category (WordPress snippet 100: wpforo_subscribes type forum / forum-topic).
-- Followers get a notification (and, once the site is live, an email) when someone starts a new discussion there.
create table if not exists forum_follows (
  user_id    text not null references "user"(id) on delete cascade,
  forum_id   bigint not null references forums(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, forum_id)
);
create index if not exists forum_follows_forum on forum_follows (forum_id);

-- Idempotent import of WordPress category follows (re-run before cutover).
insert into forum_follows (user_id, forum_id)
select u.id, (d->>'itemid')::bigint
from (select data d from staging.wp_raw where kind = 'tbl:wpforo_subscribes') s
join "user" u on u."wpUserId" = (d->>'userid')::bigint
where d->>'type' in ('forum', 'forum-topic') and d->>'active' = '1'
  and exists (select 1 from forums f where f.id = (d->>'itemid')::bigint)
on conflict do nothing;
