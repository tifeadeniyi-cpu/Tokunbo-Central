-- WordPress members -> Better Auth. Keeps each member's WordPress password hash (checked by src/lib/wp-password.ts),
-- username (they can sign in with it) and role. Re-runnable: updates name, email, role and password from WordPress,
-- so run it again right before the domain moves to pick up new members and password changes.
insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt", "username", "role", "wpUserId")
select 'wp_' || (u.data->>'ID'),
  coalesce(nullif(u.data->>'display_name', ''), u.data->>'user_login'),
  lower(u.data->>'user_email'), true,
  coalesce((u.data->>'user_registered')::timestamp at time zone 'UTC', now()), now(),
  u.data->>'user_login',
  coalesce((select case when m.data->>'meta_value' like '%"administrator"%' then 'administrator'
                        when m.data->>'meta_value' like '%"editor"%' then 'editor'
                        when m.data->>'meta_value' like '%"author"%' then 'author'
                        else 'subscriber' end
            from staging.wp_raw m where m.kind = 'tbl:usermeta' and m.data->>'meta_key' = 'wp_capabilities'
              and m.data->>'user_id' = u.data->>'ID' limit 1), 'subscriber'),
  (u.data->>'ID')::int
from staging.wp_raw u where u.kind = 'tbl:users' and coalesce(u.data->>'user_email', '') <> ''
on conflict ("id") do update set "name" = excluded."name", "email" = excluded."email", "username" = excluded."username",
  "role" = excluded."role", "updatedAt" = now();

insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
select 'wpacct_' || (u.data->>'ID'), 'wp_' || (u.data->>'ID'), 'credential', 'wp_' || (u.data->>'ID'), u.data->>'user_pass', now(), now()
from staging.wp_raw u where u.kind = 'tbl:users' and coalesce(u.data->>'user_email', '') <> ''
on conflict ("id") do update set "password" = excluded."password", "updatedAt" = now();
