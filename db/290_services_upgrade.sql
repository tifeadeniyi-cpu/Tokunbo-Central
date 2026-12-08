-- Services upgrade page (/community/services/upgrade/, WordPress snippet 83 "TC: Upgrade page").
-- 1) Its stylesheet copied verbatim into site_css. WordPress scoped the button rules to body.tc-sage; the new page
--    has no such body class, so those selectors drop it. body.tcug-on rules only hid WordPress theme chrome.
-- 2) Upgrade requests. WordPress stored a tc_claim_request on the listing and emailed info@ when payment could not
--    start; the app records each request here until card payment arrives with the Stripe step.
insert into site_css (key, css, source)
select 'upgrade', replace(substring(data->>'code' from $re$<style id="tcug-css">\n(.*?)\n</style>$re$), 'body.tc-sage .tcug-btn', 'body .tcug-btn'), 'snippet 83'
from staging.wp_raw where kind = 'snippet' and wp_id = 83
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();

create table if not exists listing_upgrade_requests (
  id bigserial primary key,
  user_id text not null,
  listing_wp_id bigint,                -- null when the member asked us to add a new business
  new_listing jsonb,                   -- name, category, city, state, country, phone, email, website, description
  plan text not null check (plan in ('enhanced', 'premium')),
  price numeric not null,
  role text not null default '',
  verify text not null default '',
  status text not null default 'awaiting_payment',  -- awaiting_payment | paid | done | declined
  payment_ref text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists listing_upgrade_requests_user on listing_upgrade_requests (user_id, created_at desc);
