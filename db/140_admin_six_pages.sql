-- Tables behind the six fully built admin pages (Dashboard, Approval Inbox, Members, Community, Support,
-- Content & Media). Everything here is new and owned by the admin portal; nothing alters a table the public
-- site imports from WordPress. Overlays (editorial_items, media_overrides, feed_overrides, forum_category_settings)
-- sit beside the imported rows so a WordPress re-import can't erase staff decisions.
-- Rollback: drop the tables created below; drop columns resolved_at/last_activity_at from support_messages.

-- Outbox: every message the portal would send to a member. Without an email provider the row is kept with
-- status 'not_sent' and the reason, so the case shows exactly what was (not) delivered. idem_key stops a
-- double-clicked button from sending twice.
create table if not exists admin_messages (
  id           bigserial primary key,
  channel      text not null default 'email' check (channel in ('email')),
  to_user_id   text references "user"(id) on delete set null,
  to_address   text not null default '',
  subject      text not null,
  body         text not null,
  object_type  text not null,
  object_id    text not null,
  idem_key     text not null unique,
  status       text not null check (status in ('not_sent','queued','sent','failed')),
  status_note  text not null default '',
  provider_id  text not null default '',
  created_by   text references "user"(id) on delete set null,
  created_at   timestamptz not null default now(),
  sent_at      timestamptz
);
create index if not exists admin_messages_object on admin_messages (object_type, object_id, created_at);

-- Reviewer checklist ticks (Approval Inbox, publishing checklist). Automatic checks are computed; manual ones
-- are recorded here with who confirmed them.
create table if not exists admin_checks (
  object_type text not null,
  object_id   text not null,
  check_key   text not null,
  checked_by  text references "user"(id) on delete set null,
  checked_at  timestamptz not null default now(),
  primary key (object_type, object_id, check_key)
);

-- Read-only "view as member" grants: reason required, short expiry, audited.
create table if not exists admin_view_grants (
  id         bigserial primary key,
  staff_id   text not null references "user"(id) on delete cascade,
  member_id  text not null references "user"(id) on delete cascade,
  reason     text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Paid promotions and directory submissions booked through the WordPress Forminator forms.
create table if not exists service_orders (
  id              bigint primary key,            -- Forminator entry id (new-site orders from 1,000,000)
  form_id         int not null,
  form_slug       text not null default '',
  kind            text not null check (kind in ('promotion','directory_submission','faith_listing')),
  products        text[] not null default '{}',
  amount_minor    int not null default 0,
  currency        text not null default 'usd',
  name            text not null default '',
  email           text not null default '',
  phone           text not null default '',
  business        text not null default '',
  destination_url text not null default '',
  brief           text not null default '',
  asset_url       text not null default '',
  consent         boolean not null default false,
  payment_state   text not null check (payment_state in ('not_required','checkout_started','paid','refunded')),
  checkout_ref    text not null default '',
  is_test         boolean not null default false,
  received_at     timestamptz not null,
  review_status   text not null default 'pending' check (review_status in ('pending','changes_requested','approved','rejected')),
  fulfillment     text not null default 'not_started' check (fulfillment in ('not_started','scheduled','delivered','cancelled')),
  decision_reason text not null default '',
  decided_at      timestamptz,
  raw             jsonb not null default '{}'
);

with e as (
  select (data->>'entry_id')::bigint id, (data->>'form_id')::int form_id, (data->>'date_created')::timestamp at
  from staging.wp_raw where kind = 'tbl:frmt_form_entry' and (data->>'form_id')::int in (87, 923, 4102, 4103, 4104, 4105, 4106)
), m as (
  select (data->>'entry_id')::bigint id, jsonb_object_agg(data->>'meta_key', data->>'meta_value') meta
  from staging.wp_raw where kind = 'tbl:frmt_form_entry_meta' and data->>'meta_key' not in ('_forminator_user_ip') group by 1
), f as (
  select (data->>'ID')::int form_id, data->>'post_title' slug from staging.wp_raw where kind = 'tbl:posts' and data->>'post_type' = 'forminator_forms'
)
insert into service_orders (id, form_id, form_slug, kind, products, amount_minor, name, email, phone, business, destination_url, brief, asset_url,
  consent, payment_state, checkout_ref, is_test, received_at, raw)
select e.id, e.form_id, coalesce(f.slug, ''),
  case when e.form_id = 87 then 'directory_submission' when e.form_id = 4106 then 'faith_listing' else 'promotion' end,
  array(select v from jsonb_each_text(m.meta) x(k, v) where (k like 'checkbox-%' or k like 'select-%') and v not ilike 'no %' and v <> '' order by k),
  round(coalesce(nullif(m.meta->>'calculation-1', '')::numeric, 0) * 100)::int,
  coalesce(nullif(substring(m.meta->>'name-1' from 'first-name";s:\d+:"([^"]*)"') || ' ' || coalesce(substring(m.meta->>'name-1' from 'last-name";s:\d+:"([^"]*)"'), ''), ' '), m.meta->>'name-1', ''),
  coalesce(m.meta->>'email-1', ''), coalesce(m.meta->>'phone-1', ''),
  coalesce(nullif(m.meta->>'text-2', ''), nullif(m.meta->>'text-7', ''), nullif(m.meta->>'text-1', ''), ''),
  coalesce(nullif(m.meta->>'url-1', ''), nullif(m.meta->>'url-2', ''), ''),
  concat_ws(E'\n\n', nullif(m.meta->>'textarea-1', ''), nullif(m.meta->>'textarea-2', ''), nullif(m.meta->>'textarea-3', ''), nullif(m.meta->>'textarea-4', ''), nullif(m.meta->>'textarea-6', '')),
  coalesce(substring(m.meta->>'upload-1' from 's:\d+:"(https?://[^"]+)"'), ''),
  coalesce(m.meta->>'consent-1', '') = 'checked',
  case when coalesce(m.meta->>'stripe-ocs-1', '') like '%COMPLETED%' then 'paid'
       when coalesce(m.meta->>'tc_payment', '') like 'pending%' then 'checkout_started'
       when round(coalesce(nullif(m.meta->>'calculation-1', '')::numeric, 0) * 100) = 0 then 'not_required'
       else 'checkout_started' end,
  coalesce(substring(m.meta->>'tc_payment' from '(cs_[A-Za-z0-9_]+)'), ''),
  concat(m.meta->>'name-1', ' ', m.meta->>'text-1', ' ', m.meta->>'text-2', ' ', m.meta->>'text-7') ~* '(\mtest\M|zz test|please ignore|delete me)',
  e.at at time zone 'UTC',
  m.meta - '_forminator_choice_values' - 'stripe-ocs-1' - '_stripe_webhook_processing_lock'
from e join m on m.id = e.id left join f on f.form_id = e.form_id
on conflict (id) do update set products = excluded.products, amount_minor = excluded.amount_minor, payment_state =
  case when service_orders.payment_state = 'refunded' then 'refunded' else excluded.payment_state end, raw = excluded.raw;

-- Member details kept on WordPress user meta: country/city, and the spam shield's strike and ban record.
create table if not exists member_admin_profile (
  user_id       text primary key references "user"(id) on delete cascade,
  country       text not null default '',
  city          text not null default '',
  wp_strikes    int not null default 0,
  wp_banned     boolean not null default false,
  wp_ban_reason text not null default ''
);
insert into member_admin_profile (user_id, country, city, wp_strikes, wp_banned, wp_ban_reason)
select u.id,
  coalesce(max(um.data->>'meta_value') filter (where um.data->>'meta_key' = 'tc_country'), ''),
  coalesce(max(um.data->>'meta_value') filter (where um.data->>'meta_key' = 'tc_city'), ''),
  coalesce(nullif(max(um.data->>'meta_value') filter (where um.data->>'meta_key' = 'tcss_strikes'), '')::int, 0),
  coalesce(max(um.data->>'meta_value') filter (where um.data->>'meta_key' = 'tcss_banned'), '') not in ('', '0'),
  coalesce(max(um.data->>'meta_value') filter (where um.data->>'meta_key' = 'tcss_ban_reason'), '')
from "user" u join staging.wp_raw um on um.kind = 'tbl:usermeta' and (um.data->>'user_id')::int = u."wpUserId"
  and um.data->>'meta_key' in ('tc_country', 'tc_city', 'tcss_strikes', 'tcss_banned', 'tcss_ban_reason')
group by u.id
on conflict (user_id) do update set country = excluded.country, city = excluded.city, wp_strikes = excluded.wp_strikes,
  wp_banned = excluded.wp_banned, wp_ban_reason = excluded.wp_ban_reason;

-- WordPress spam-shield bans become community restrictions, once, so they show under Restricted and can be appealed.
insert into admin_member_restrictions (user_id, scope, reason)
select p.user_id, 'community', 'Carried over from the WordPress spam shield' || coalesce(': ' || nullif(p.wp_ban_reason, ''), '')
from member_admin_profile p where p.wp_banned
  and not exists (select 1 from admin_member_restrictions r where r.user_id = p.user_id and r.reason like 'Carried over from the WordPress spam shield%');

-- Community: warnings, appeals, announcements and category visibility.
create table if not exists member_warnings (
  id          bigserial primary key,
  user_id     text not null references "user"(id) on delete cascade,
  policy      text not null,
  reason      text not null,
  object_type text not null default '',
  object_id   text not null default '',
  created_by  text references "user"(id) on delete set null,
  created_at  timestamptz not null default now()
);
create table if not exists moderation_appeals (
  id              bigserial primary key,
  user_id         text not null references "user"(id) on delete cascade,
  object_type     text not null,
  object_id       text not null,
  statement       text not null,
  status          text not null default 'open' check (status in ('open','upheld','overturned')),
  opened_by       text references "user"(id) on delete set null,
  decided_by      text references "user"(id) on delete set null,
  decision_reason text not null default '',
  created_at      timestamptz not null default now(),
  decided_at      timestamptz
);
create table if not exists forum_category_settings (
  forum_id   bigint primary key,
  hidden     boolean not null default false,
  updated_by text references "user"(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Support conversation.
alter table support_messages add column if not exists resolved_at timestamptz;
alter table support_messages add column if not exists last_activity_at timestamptz;
update support_messages set last_activity_at = received_at where last_activity_at is null;
create table if not exists support_replies (
  id         bigserial primary key,
  message_id bigint not null references support_messages(id) on delete cascade,
  kind       text not null check (kind in ('reply','note')),
  body       text not null,
  author_id  text references "user"(id) on delete set null,
  outbox_id  bigint references admin_messages(id),
  created_at timestamptz not null default now()
);
create index if not exists support_replies_msg on support_replies (message_id, created_at);
create table if not exists support_drafts (
  message_id bigint not null references support_messages(id) on delete cascade,
  user_id    text not null references "user"(id) on delete cascade,
  kind       text not null default 'reply',
  body       text not null,
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create table if not exists admin_saved_replies (
  id         bigserial primary key,
  title      text not null,
  body       text not null,
  created_by text references "user"(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists help_articles (
  id         bigserial primary key,
  title      text not null,
  body       text not null,
  tags       text not null default '',
  updated_by text references "user"(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Content & Media: editorial workflow overlay for articles and curated feed items.
create table if not exists editorial_items (
  source          text not null,                 -- 'post' or 'feed:<feed key>'
  ref             text not null,                 -- post wp_id, or the feed item's link
  workflow        text not null default 'draft' check (workflow in ('draft','in_review','changes_requested','approved','scheduled','published','needs_update','archived')),
  owner_id        text references "user"(id) on delete set null,
  editor_id       text references "user"(id) on delete set null,
  scheduled_for   timestamptz,
  timezone        text not null default 'America/Chicago',
  review_by       date,
  source_url      text not null default '',
  attribution     text not null default '',
  is_external     boolean not null default false,
  rights_note     text not null default '',
  consent_ref     text not null default '',
  sponsored       boolean not null default false,
  sponsor_label   text not null default '',
  seo_title       text not null default '',
  seo_description text not null default '',
  social_title    text not null default '',
  correction      text not null default '',
  version         int not null default 1,
  updated_by      text references "user"(id) on delete set null,
  updated_at      timestamptz not null default now(),
  primary key (source, ref)
);
create table if not exists content_revisions (
  id           bigserial primary key,
  post_wp_id   bigint not null,
  kind         text not null check (kind in ('edit','correction','restore','import')),
  title        text not null,
  excerpt_html text not null default '',
  content_html text not null default '',
  note         text not null default '',
  saved_by     text references "user"(id) on delete set null,
  saved_at     timestamptz not null default now()
);
create index if not exists content_revisions_post on content_revisions (post_wp_id, saved_at desc);
create table if not exists media_overrides (
  wp_id         bigint primary key,
  alt           text,
  caption       text,
  credit        text not null default '',
  rights_status text not null default 'unknown' check (rights_status in ('unknown','owned','licensed','permission','public_domain','restricted')),
  rights_note   text not null default '',
  version       int not null default 1,
  updated_by    text references "user"(id) on delete set null,
  updated_at    timestamptz not null default now()
);
create table if not exists feed_overrides (
  feed_key   text not null,
  item_key   text not null,
  hidden     boolean not null default false,
  title      text,
  note       text not null default '',
  updated_by text references "user"(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (feed_key, item_key)
);

insert into admin_sla (type, label, hours, note) values ('dirsub', 'Directory submissions', 48, 'Public page: within two business days')
on conflict (type) do nothing;
insert into admin_settings (key, value) values ('business_days', '[1,2,3,4,5]') on conflict (key) do nothing;

-- Business-day deadlines: commitments are stored in hours; whole days are counted on the business days listed in
-- admin_settings.business_days (ISO weekday numbers, Monday = 1), so a 48-hour commitment received on Friday is
-- due on Tuesday.
create or replace function admin_due(start_at timestamptz, hours int) returns timestamptz language plpgsql stable as $$
declare days int := ceil(hours / 24.0); d timestamptz := start_at; bd int[];
begin
  select array(select jsonb_array_elements_text(value)::int) into bd from admin_settings where key = 'business_days';
  if bd is null or cardinality(bd) = 0 then return start_at + make_interval(hours => hours); end if;
  while days > 0 loop
    d := d + interval '1 day';
    if extract(isodow from d at time zone 'America/Chicago')::int = any(bd) then days := days - 1; end if;
  end loop;
  return d;
end $$;
