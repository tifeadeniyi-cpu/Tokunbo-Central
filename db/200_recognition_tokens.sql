-- Recognition & Tokens admin (portal thread). Idempotent: safe to run more than once.
-- Tokens are platform credits: no cash value, withdrawals or transfers anywhere in this schema.
-- Source of truth for the starting rules is WordPress Code Snippets 198 (engine defaults; no tctk_settings override
-- was in the export), 201 (listings, invites), 203 (iCount, 500) and 214 (recognition costs).

-- ---------- Ledger: link corrections, rules and related records. Still append-only (trigger from db/110). ----------
alter table token_ledger add column if not exists rule_key     text not null default '';
alter table token_ledger add column if not exists rule_version int;
alter table token_ledger add column if not exists reverses_id  bigint references token_ledger(id);
alter table token_ledger add column if not exists related_type text not null default '';
alter table token_ledger add column if not exists related_id   text not null default '';
-- One compensating entry per original entry, so a retried reversal can't post twice.
create unique index if not exists token_ledger_one_reversal on token_ledger (reverses_id) where reverses_id is not null;
create index if not exists token_ledger_related on token_ledger (related_type, related_id) where related_type <> '';
create index if not exists token_ledger_created on token_ledger (created_at desc);

-- Lifetime policy (also shown on the Status levels tab):
--   counts: positive entries except refunds and staff adjustments; clawbacks and reversals of earnings (negative).
--   doesn't count: spending, refunds of spending (they return spendable tokens only), staff adjustments.
create or replace function token_counts_lifetime(kind text, amount int) returns boolean language sql immutable as $$
  select case when kind in ('refund','adjustment') then false
              when kind in ('clawback','reversal') then true
              else amount > 0 end $$;

create or replace view token_balances as
  select user_id, sum(amount)::int spendable,
    coalesce(sum(amount) filter (where token_counts_lifetime(kind, amount)), 0)::int lifetime,
    count(*)::int entries, max(created_at) last_at
  from token_ledger group by user_id;

/**
 * The only way the app posts a ledger entry. One statement, one transaction:
 *  - a per-member advisory lock serialises concurrent posts, so two simultaneous spends can't overdraw;
 *  - (user, kind, ref) is unique, so a retried request returns the first entry ('duplicate') instead of posting again;
 *  - debits check the balance unless p_allow_negative (only compensating clawbacks may take a balance below zero);
 *  - a reversal must point at an entry of the same member, with the opposite sign, for no more than the original.
 */
create or replace function token_post(p_user text, p_amount int, p_kind text, p_ref text, p_note text, p_actor text,
    p_rule_key text default '', p_rule_version int default null, p_reverses bigint default null,
    p_related_type text default '', p_related_id text default '', p_allow_negative boolean default false)
  returns table (entry_id bigint, outcome text, balance int) language plpgsql as $$
declare v_existing bigint; v_bal int; v_orig record;
begin
  if p_amount = 0 or p_amount is null then return query select null::bigint, 'zero'::text, null::int; return; end if;
  perform pg_advisory_xact_lock(hashtext('tokens:' || p_user));
  select id into v_existing from token_ledger where user_id = p_user and kind = p_kind and ref = p_ref;
  if v_existing is not null then
    return query select v_existing, 'duplicate'::text, (select coalesce(sum(amount), 0)::int from token_ledger where user_id = p_user); return;
  end if;
  if p_reverses is not null then
    select id, user_id, amount into v_orig from token_ledger where id = p_reverses;
    if v_orig.id is null or v_orig.user_id <> p_user or sign(v_orig.amount) = sign(p_amount) or abs(p_amount) > abs(v_orig.amount) then
      return query select null::bigint, 'bad_reversal'::text, null::int; return;
    end if;
    if exists (select 1 from token_ledger where reverses_id = p_reverses) then
      return query select (select id from token_ledger where reverses_id = p_reverses), 'already_reversed'::text, null::int; return;
    end if;
  end if;
  select coalesce(sum(amount), 0)::int into v_bal from token_ledger where user_id = p_user;
  if p_amount < 0 and not p_allow_negative and v_bal + p_amount < 0 then
    return query select null::bigint, 'insufficient'::text, v_bal; return;
  end if;
  insert into token_ledger (user_id, kind, ref, amount, note, actor_id, rule_key, rule_version, reverses_id, related_type, related_id)
    values (p_user, p_kind, p_ref, p_amount, left(p_note, 300), p_actor, coalesce(p_rule_key, ''), p_rule_version, p_reverses, coalesce(p_related_type, ''), coalesce(p_related_id, ''))
    returning id into v_existing;
  return query select v_existing, 'posted'::text, v_bal + p_amount;
end $$;

-- ---------- Rules (versioned; a change is a new version, effective from a date, never an edit) ----------
create table if not exists token_rules (
  id             bigint primary key generated by default as identity (start with 1000000),
  key            text not null,
  version        int not null,
  direction      text not null check (direction in ('earn','spend')),
  label          text not null,
  amount         int not null check (amount >= 0 and amount <= 100000),
  limit_kind     text not null default 'none' check (limit_kind in ('none','daily_pool','per_day','once','once_per_item','monthly')),
  limit_value    int,
  eligibility    text not null default '',
  exceptions     text not null default '',
  reversal       text not null default '',
  enabled        boolean not null default true,
  effective_from timestamptz not null default now(),
  reason         text not null default '',
  source         text not null default '',
  created_by     text references "user"(id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (key, version)
);
insert into token_rules (key, version, direction, label, amount, limit_kind, limit_value, eligibility, exceptions, reversal, source, effective_from) values
  ('discussion', 1, 'earn', 'Start a discussion', 5, 'daily_pool', null, 'Approved forum topic by a confirmed member', 'Topics in staff-only forums', 'Clawed back if the topic is removed', 'Snippet 198 earn_discussion', '2026-01-01'),
  ('story', 1, 'earn', 'Submit a story', 5, 'daily_pool', null, 'Story submission accepted for review', '', 'Clawed back if rejected as spam', 'Snippet 198 earn_story', '2026-01-01'),
  ('reply', 1, 'earn', 'Qualifying reply', 2, 'daily_pool', null, 'Approved reply in someone else''s topic', 'Replies in your own topic', 'Clawed back if the reply is removed', 'Snippet 198 earn_reply', '2026-01-01'),
  ('solved', 1, 'earn', 'Reply marked as the solution', 10, 'daily_pool', null, 'Reply chosen as best answer by the topic author', 'Marking your own reply', 'Clawed back if the reply is removed', 'Snippet 198 earn_solved', '2026-01-01'),
  ('connection', 1, 'earn', 'Make a connection', 2, 'daily_pool', null, 'Accepted connection between two members', '', '', 'Snippet 198 earn_connection', '2026-01-01'),
  ('visit', 1, 'earn', 'Daily visit', 1, 'per_day', 1, 'Signed-in visit', '', '', 'Snippet 198 earn_visit', '2026-01-01'),
  ('recognised', 1, 'earn', 'Receive a recognition', 3, 'once_per_item', null, 'Recognition from another member', 'Recognising yourself', '', 'Snippet 198 earn_recognised (not in the daily pool)', '2026-01-01'),
  ('profile', 1, 'earn', 'Complete your profile', 50, 'once', null, 'Profile fields completed', '', '', 'Snippet 198 earn_profile', '2026-01-01'),
  ('listing', 1, 'earn', 'Add an eligible directory listing', 250, 'once_per_item', null, 'Published listing or resource page added by the member', 'Listings later merged or removed', 'Clawed back if the listing is removed', 'Snippet 201 earn_listing', '2026-01-01'),
  ('invite', 1, 'earn', 'Qualified referral', 100, 'monthly', 20, 'Invited member confirms their email', 'Self-referral', 'Reversed if the referral is rejected after review', 'Snippet 201 earn_invite, invite_cap', '2026-01-01'),
  ('icount', 1, 'earn', 'iCount participation', 500, 'once', null, 'Member completed iCount (completion flag only, never answers)', '', '', 'Snippet 203 TCIR_POINTS (posted as kind grant on WordPress)', '2026-01-01'),
  ('recognise', 1, 'spend', 'Send a recognition', 10, 'none', null, 'Confirmed member', 'Same recipient again within 2 days', 'Refunded if the recognition is rejected', 'Snippet 198 cost_recognise / 214 base_tokens', '2026-01-01'),
  ('feature_web', 1, 'spend', 'Feature a recognition on the website', 50, 'none', null, 'Public recognition', '', 'Refunded if the feature is declined', 'Snippet 214 web_tokens', '2026-01-01'),
  ('feature_social', 1, 'spend', 'Feature a recognition on social media', 100, 'none', null, 'Public recognition', '', 'Refunded if the feature is declined', 'Snippet 214 social_tokens', '2026-01-01'),
  ('feature_news', 1, 'spend', 'Feature a recognition in the newsletter', 75, 'none', null, 'Public recognition', '', 'Refunded if the feature is declined', 'Snippet 214 news_tokens', '2026-01-01'),
  ('spotlight', 1, 'spend', 'Spotlight nomination', 150, 'none', null, 'Confirmed member; alternative to the $25 card fee', '', 'Refunded if the nomination is declined or cancelled', 'Snippet 198 cost_spotlight', '2026-01-01'),
  ('share', 1, 'spend', 'Guaranteed content share', 300, 'none', null, 'Story submission', '', 'Refunded if the submission can''t be shared', 'Snippet 198 cost_share', '2026-01-01')
on conflict (key, version) do nothing;

insert into admin_settings (key, value) values ('token_settings', jsonb_build_object(
  'daily_pool_cap', 50, 'adjustments_count_lifetime', false,
  'source', 'WordPress Snippet 198 defaults (daily_cap 50). WordPress still awards and spends tokens until member activity moves.'))
on conflict (key) do nothing;

-- ---------- Status levels (a change is a new version of the whole set) ----------
create table if not exists token_tiers (
  version     int not null,
  position    int not null,
  name        text not null,
  threshold   int not null check (threshold >= 0),
  color       text not null default '#244D3B',
  description text not null default '',
  benefits    text not null default '',
  reason      text not null default '',
  created_by  text references "user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (version, position),
  unique (version, threshold)
);
insert into token_tiers (version, position, name, threshold, color, reason) values
  (1, 1, 'Newcomer', 0, '#2E4F2B', 'WordPress Snippet 198 tiers (tier_1..tier_4 = 50, 200, 600, 1500)'),
  (1, 2, 'Rising Voice', 50, '#70062C', ''), (1, 3, 'Contributor', 200, '#4B6B3F', ''),
  (1, 4, 'Community Champion', 600, '#1F4A33', ''), (1, 5, 'Tokunbo Ambassador', 1500, '#5C0A24', '')
on conflict do nothing;

-- ---------- Recognition (WordPress tables tc_recog/tc_recognitions weren't in the export; rows start here) ----------
create table if not exists recognitions (
  id               bigint primary key generated by default as identity (start with 1000000),
  wp_id            bigint unique,
  from_user_id     text references "user"(id) on delete set null,
  attribution      text not null default 'member' check (attribution in ('member','staff','team')),
  to_user_id       text references "user"(id) on delete set null,
  to_name          text not null default '',
  category         text not null default 'member',
  reason_key       text not null default '',
  title            text not null default '',
  message          text not null,
  context          text not null default '',
  visibility       text not null default 'public' check (visibility in ('public','members','private')),
  show_sender      boolean not null default true,
  destination      text not null default 'wall' check (destination in ('wall','web','social','newsletter','none')),
  token_cost       int not null default 0 check (token_cost >= 0),
  debit_entry_id   bigint references token_ledger(id),
  funding          text not null default 'none' check (funding in ('none','tokens','card','staff')),
  review           text not null default 'submitted' check (review in ('submitted','in_review','changes_requested','approved','rejected')),
  publication      text not null default 'unpublished' check (publication in ('unpublished','published','withdrawn')),
  checks           jsonb not null default '{}',
  reviewer_id      text references "user"(id) on delete set null,
  flagged          boolean not null default false,
  flag_reason      text not null default '',
  decision_reason  text not null default '',
  published_at     timestamptz,
  version          int not null default 1,
  created_by       text references "user"(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (to_user_id is not null or to_name <> '')
);
create index if not exists recognitions_review on recognitions (review, created_at);

-- ---------- Spotlight nominations: review, consent, funding, production and publication stay separate ----------
create table if not exists spotlight_nominations (
  id               bigint primary key generated by default as identity (start with 1000000),
  wp_ref           text unique,
  nominator_id     text references "user"(id) on delete set null,
  nominator_name   text not null default '',
  nominee_user_id  text references "user"(id) on delete set null,
  nominee_name     text not null,
  nominee_city     text not null default '',
  nominee_email    text not null default '',                -- restricted: shown only with members.pii
  nominee_social   text not null default '',
  category         text not null default 'other',
  narrative        text not null,
  links            text not null default '',
  images           text not null default '',
  preferences      text not null default '',
  funding          text not null default 'tokens' check (funding in ('tokens','card','waived')),
  funding_state    text not null default 'unpaid' check (funding_state in ('unpaid','paid','refund_due','refunded')),
  debit_entry_id   bigint references token_ledger(id),
  payment_ref      text not null default '',
  consent          text not null default 'not_requested' check (consent in ('not_requested','requested','granted','declined','withdrawn')),
  stage            text not null default 'submitted' check (stage in ('submitted','under_review','changes_requested','accepted','in_production','scheduled','published','declined','cancelled')),
  editor_id        text references "user"(id) on delete set null,
  target_date      date,
  content_post_id  bigint unique,                           -- the one Content & Media post this becomes (no duplicates)
  flagged          boolean not null default false,
  flag_reason      text not null default '',
  decision_reason  text not null default '',
  version          int not null default 1,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create table if not exists spotlight_consent_events (
  id            bigint primary key generated by default as identity (start with 1000000),
  nomination_id bigint not null references spotlight_nominations(id) on delete cascade,
  state         text not null check (state in ('requested','granted','declined','withdrawn')),
  method        text not null default '',                   -- email reply, form, phone...
  evidence      text not null default '',
  recorded_by   text references "user"(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- ---------- Redemptions: every token-funded benefit; funding/refund kept apart from fulfillment ----------
create table if not exists token_redemptions (
  id              bigint primary key generated by default as identity (start with 1000000),
  user_id         text not null references "user"(id) on delete restrict,
  benefit         text not null,                            -- token_rules key (direction spend)
  rule_version    int,
  tokens          int not null check (tokens >= 0),
  debit_entry_id  bigint references token_ledger(id),
  refund_entry_id bigint references token_ledger(id),
  refund_state    text not null default 'none' check (refund_state in ('none','requested','refunded','failed')),
  state           text not null default 'requested' check (state in ('requested','under_review','awaiting_member','approved','in_progress','fulfilled','declined','cancelled')),
  owner_id        text references "user"(id) on delete set null,
  target_date     date,
  instructions    text not null default '',
  related_type    text not null default '',
  related_id      text not null default '',
  evidence_url    text not null default '',
  evidence_ref    text not null default '',
  member_update   text not null default '',
  decision_reason text not null default '',
  version         int not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists token_redemptions_state on token_redemptions (state, created_at);

-- ---------- Referrals ----------
create table if not exists token_referrals (
  id              bigint primary key generated by default as identity (start with 1000000),
  referrer_id     text not null references "user"(id) on delete cascade,
  referred_id     text not null unique references "user"(id) on delete cascade,  -- one referrer per member
  registered_at   timestamptz,
  qualification   text not null default 'pending' check (qualification in ('pending','qualified','under_review','rejected')),
  reward          text not null default 'none' check (reward in ('none','rewarded','reversed','capped')),
  reward_entry_id bigint references token_ledger(id),
  signals         jsonb not null default '[]',
  decision_reason text not null default '',
  version         int not null default 1,
  created_at      timestamptz not null default now(),
  check (referrer_id <> referred_id)
);
-- From WordPress usermeta tctx_invited_by / tctx_invited_at / tctx_invite_paid, and the invite ledger entries.
insert into token_referrals (referrer_id, referred_id, registered_at, qualification, reward, reward_entry_id)
select 'wp_' || (m.data->>'meta_value'), 'wp_' || (m.data->>'user_id'),
  (select to_timestamp((a.data->>'meta_value')::bigint) from staging.wp_raw a where a.kind = 'tbl:usermeta' and a.data->>'meta_key' = 'tctx_invited_at' and a.data->>'user_id' = m.data->>'user_id' limit 1),
  case when exists (select 1 from staging.wp_raw p where p.kind = 'tbl:usermeta' and p.data->>'meta_key' = 'tctx_invite_paid' and p.data->>'user_id' = m.data->>'user_id') then 'qualified' else 'pending' end,
  case when l.id is not null then 'rewarded' when exists (select 1 from staging.wp_raw p where p.kind = 'tbl:usermeta' and p.data->>'meta_key' = 'tctx_invite_paid' and p.data->>'user_id' = m.data->>'user_id') then 'capped' else 'none' end,
  l.id
from staging.wp_raw m
left join token_ledger l on l.kind = 'invite' and l.ref = 'invite:' || (m.data->>'user_id') and l.user_id = 'wp_' || (m.data->>'meta_value')
where m.kind = 'tbl:usermeta' and m.data->>'meta_key' = 'tctx_invited_by' and m.data->>'meta_value' ~ '^\d+$'
  and m.data->>'meta_value' <> m.data->>'user_id'
  and exists (select 1 from "user" u where u.id = 'wp_' || (m.data->>'meta_value'))
  and exists (select 1 from "user" u where u.id = 'wp_' || (m.data->>'user_id'))
on conflict (referred_id) do nothing;

-- ---------- Reconciliation runs (the page never says "balanced" without one) ----------
create table if not exists token_reconciliation_runs (
  id         bigint primary key generated by default as identity (start with 1000000),
  ran_by     text references "user"(id) on delete set null,
  ran_at     timestamptz not null default now(),
  ok         boolean not null,
  summary    jsonb not null
);

insert into admin_sla (type, label, hours, active) values
  ('recognition', 'Recognition review', 48, false), ('nomination', 'Spotlight nomination review', 72, false)
on conflict (type) do nothing;
