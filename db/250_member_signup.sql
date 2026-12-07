-- Sign-up and password reset move from WordPress to the app.
-- member_origin: the "Where are you from?" answer every member gives at sign-up (WordPress snippet 223, user meta
-- tc_heritage / tc_origin_town / tc_origin_basis / tc_origin_rel). basis 'family' means the member is married to or
-- related to someone of African origin, and country/town are that relative's.
-- auth_throttle: counts sign-up, reset and resend requests per IP and per email so the forms can't be used to spam.
-- Additive and re-runnable; re-run before cutover to pick up members who joined on WordPress in the meantime.
create table if not exists member_origin (
  user_id text primary key references "user"(id) on delete cascade,
  country text not null,
  town text,
  basis text not null default 'self' check (basis in ('self', 'family')),
  relationship text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists auth_throttle (
  id bigserial primary key,
  bucket text not null,
  at timestamptz not null default now()
);
create index if not exists auth_throttle_bucket_at on auth_throttle (bucket, at);

insert into member_origin (user_id, country, town, basis, relationship)
select 'wp_' || (h.data->>'user_id'), h.data->>'meta_value',
  nullif((select t.data->>'meta_value' from staging.wp_raw t where t.kind = 'tbl:usermeta' and t.data->>'meta_key' = 'tc_origin_town' and t.data->>'user_id' = h.data->>'user_id' limit 1), ''),
  case when (select b.data->>'meta_value' from staging.wp_raw b where b.kind = 'tbl:usermeta' and b.data->>'meta_key' = 'tc_origin_basis' and b.data->>'user_id' = h.data->>'user_id' limit 1) = 'family' then 'family' else 'self' end,
  nullif((select r.data->>'meta_value' from staging.wp_raw r where r.kind = 'tbl:usermeta' and r.data->>'meta_key' = 'tc_origin_rel' and r.data->>'user_id' = h.data->>'user_id' limit 1), '')
from staging.wp_raw h
where h.kind = 'tbl:usermeta' and h.data->>'meta_key' = 'tc_heritage' and coalesce(h.data->>'meta_value', '') <> ''
  and exists (select 1 from "user" u where u.id = 'wp_' || (h.data->>'user_id'))
on conflict (user_id) do update set country = excluded.country, town = excluded.town, basis = excluded.basis,
  relationship = excluded.relationship, updated_at = now();
