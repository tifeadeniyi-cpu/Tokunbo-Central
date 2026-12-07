-- Services board: service requests move from WordPress (post type tc_service_req, snippets 35 + 73) to the app.
-- WordPress had no requests yet, so nothing to import. Additive and re-runnable.
create table if not exists service_requests (
  id bigserial primary key,
  user_id text not null references "user"(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null,
  city text not null,
  state text,
  country text not null,
  timing text,
  budget text,
  allow_contact boolean not null default true,
  open boolean not null default true,
  replies int not null default 0,
  notified int not null default 0,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists service_requests_open on service_requests (open, created_at desc);

create table if not exists service_request_replies (
  id bigserial primary key,
  request_id bigint not null references service_requests(id) on delete cascade,
  user_id text not null references "user"(id) on delete cascade,
  listing_wp_id bigint,
  body text not null,
  mailed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Business owners who clicked "Stop service request emails" (WordPress user meta tc_sr_optout).
create table if not exists service_request_optout (
  user_id text primary key references "user"(id) on delete cascade,
  at timestamptz not null default now()
);
insert into service_request_optout (user_id)
select 'wp_' || (m.data->>'user_id') from staging.wp_raw m
where m.kind = 'tbl:usermeta' and m.data->>'meta_key' = 'tc_sr_optout' and m.data->>'meta_value' = '1'
  and exists (select 1 from "user" u where u.id = 'wp_' || (m.data->>'user_id'))
on conflict do nothing;
