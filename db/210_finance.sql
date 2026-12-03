-- Finance & Reports (admin portal). Additive only: new nullable or defaulted columns, new tables, views and functions.
-- No existing payment, refund or booking row is changed by this script.

-- Processor-reported facts. NULL means "not reported", never zero: the new app has no Stripe connection yet, so
-- fees, taxes and settlement come from WordPress exports or a later processor sync.
alter table payments add column if not exists processor_fee_minor bigint check (processor_fee_minor is null or processor_fee_minor >= 0);
alter table payments add column if not exists tax_minor bigint check (tax_minor is null or tax_minor >= 0);
alter table payments add column if not exists settlement_state text not null default 'unknown' check (settlement_state in ('unknown','pending','settled','not_applicable'));
alter table payments add column if not exists settlement_ref text not null default '';
alter table payments add column if not exists dispute_state text not null default 'none' check (dispute_state in ('none','open','won','lost'));

-- Refund review and processor execution are separate: status keeps the review decision (requested / approved /
-- rejected) and the processor outcome (refunded / failed); processed_at is when the processor confirmed it.
alter table refund_requests add column if not exists decision_reason text not null default '';
alter table refund_requests add column if not exists processed_at timestamptz;
alter table refund_requests add column if not exists failure text not null default '';
alter table refund_requests add column if not exists idem_key text;
create unique index if not exists refund_requests_idem on refund_requests (idem_key) where idem_key is not null;
-- One open request per payment at a time, so two people can't each approve a full refund of the same charge.
create unique index if not exists refund_requests_one_open on refund_requests (payment_id) where status in ('requested','approved');

/**
 * Creates a refund request atomically. The payment row is locked, so concurrent requests are serialised; the remaining
 * refundable amount counts requested, approved and completed refunds. Outcomes: created, duplicate (same idem key),
 * open_exists, exceeds, not_paid, unknown.
 */
create or replace function finance_request_refund(p_payment bigint, p_amount bigint, p_reason text, p_actor text, p_idem text)
  returns table (refund_id bigint, outcome text, remaining bigint) language plpgsql as $$
declare p record; v_used bigint; v_id bigint;
begin
  select id into v_id from refund_requests where idem_key = p_idem;
  if v_id is not null then return query select v_id, 'duplicate'::text, null::bigint; return; end if;
  select id, amount_minor, currency, paid_at into p from payments where id = p_payment for update;
  if p.id is null then return query select null::bigint, 'unknown'::text, null::bigint; return; end if;
  if p.paid_at is null then return query select null::bigint, 'not_paid'::text, null::bigint; return; end if;
  if exists (select 1 from refund_requests where payment_id = p_payment and status in ('requested','approved')) then
    return query select (select id from refund_requests where payment_id = p_payment and status in ('requested','approved') limit 1), 'open_exists'::text, null::bigint; return;
  end if;
  select coalesce(sum(amount_minor), 0) into v_used from refund_requests where payment_id = p_payment and status in ('requested','approved','refunded');
  if p_amount is null or p_amount <= 0 or p_amount > p.amount_minor - v_used then
    return query select null::bigint, 'exceeds'::text, p.amount_minor - v_used; return;
  end if;
  insert into refund_requests (payment_id, amount_minor, currency, reason, requested_by, idem_key)
    values (p_payment, p_amount, p.currency, left(p_reason, 1000), p_actor, p_idem) returning id into v_id;
  update payments set refund_state = 'requested' where id = p_payment and refund_state in ('none','failed');
  return query select v_id, 'created'::text, p.amount_minor - v_used - p_amount;
end $$;

/**
 * One row per checkout payment with its service, linked marketplace record and money split.
 * - Direct sales (listings, job posts, campaigns...): the whole charge is platform service income.
 * - Gig bookings and tickets: the platform fee comes from the booking or order's own fee snapshot; the rest is the
 *   provider's or organizer's allocation. If no linked record exists the split is unknown (NULL), not guessed.
 * - Refunded = refunds the processor confirmed (Finance refunds plus Gigs and Events module refunds).
 */
create or replace view finance_payments as
select p.*,
  case
    when p.product_type in ('claim','listing','basic','enhanced','premium','featured','promotion','directory','resource') or p.product_type like 'listing%' or p.product_type like 'dir%' or p.product_type like 'biz%' then 'directory'
    when p.product_type like 'job%' or p.product_type in ('hire_monthly','featured_job','search7','search30','growth','candidate_search') then 'jobs'
    when p.product_type like 'gig%' or p.product_type = 'booking' then 'gigs'
    when p.product_type like 'ticket%' or p.product_type like 'event%' then 'events'
    when p.product_type in ('ad','campaign','newsletter','sponsor','sponsorship','social') or p.product_type like 'ad\_%' or p.product_type like 'feature%' or p.product_type like 'campaign%' then 'campaigns'
    when p.product_type like 'artist%' or p.product_type like 'music%' then 'artists'
    when p.product_type like 'spotlight%' then 'spotlight'
    else 'other' end service,
  case when p.paid_at is not null then 'paid' else 'pending' end payment_state,
  (p.product_type in ('gig_order','booking','ticket')) marketplace,
  b.id booking_id, t.id ticket_order_id,
  case when p.product_type in ('gig_order','booking') then b.platform_fee_minor
       when p.product_type = 'ticket' then t.platform_fee_minor
       else p.amount_minor end platform_fee_minor,
  case when p.product_type in ('gig_order','booking') then p.amount_minor - b.platform_fee_minor
       when p.product_type = 'ticket' then p.amount_minor - t.platform_fee_minor
       else 0 end provider_allocation_minor,
  coalesce((select sum(r.amount_minor) from refund_requests r where r.payment_id = p.id and r.status = 'refunded'), 0)
    + coalesce((select sum(g.amount_minor) from gig_refunds g where b.id is not null and g.booking_id = b.id and g.status = 'recorded'), 0)
    + coalesce((select sum(e.amount_minor) from event_refunds e where t.id is not null and e.order_id = t.id and e.status = 'recorded'), 0) refunded_minor,
  b.payout_state, b.transfer_state, b.provider_id
from payments p
left join lateral (select gb.id, gb.platform_fee_minor, gb.payout_state, gb.transfer_state, gb.provider_id from gig_bookings gb
  where p.product_type in ('gig_order','booking') and (gb.wp_id::text = p.order_ref or (p.provider_ref is not null and gb.provider_ref = p.provider_ref)) order by gb.id limit 1) b on true
left join lateral (select o.id, o.platform_fee_minor from ticket_orders o
  where p.product_type = 'ticket' and (o.id::text = p.order_ref or (p.provider_ref is not null and o.provider_ref = p.provider_ref)) order by o.id limit 1) t on true;

create table if not exists finance_recon_runs (
  id               bigint primary key generated by default as identity (start with 1000000),
  ran_by           text references "user"(id) on delete set null,
  ran_at           timestamptz not null default now(),
  period_from      timestamptz,
  period_to        timestamptz,
  matched          int not null default 0,
  unmatched        int not null default 0,
  failures         int not null default 0,
  sources          jsonb not null default '{}',   -- which sources were compared and which weren't available
  summary          jsonb not null default '{}'    -- counts and amount differences per category and currency
);

create table if not exists finance_exceptions (
  key          text primary key,                  -- category:stable reference, so a rerun updates rather than duplicates
  category     text not null check (category in ('processor_without_internal','internal_unconfirmed','duplicate_reference','amount_mismatch',
                 'missing_refund','fee_mismatch','settlement_discrepancy','payout_discrepancy','missing_source')),
  severity     text not null default 'medium' check (severity in ('high','medium','low')),
  payment_id   bigint references payments(id) on delete set null,
  source_type  text not null default '',
  source_id    text not null default '',
  internal     jsonb not null default '{}',       -- what our records say
  external     jsonb not null default '{}',       -- what the other source says (empty when it isn't connected)
  amount_minor bigint,
  currency     text not null default '',
  detail       text not null default '',
  status       text not null default 'open' check (status in ('open','investigating','resolved','cleared')),
  owner_id     text references "user"(id) on delete set null,
  explanation  text not null default '',
  resolution   text not null default '',
  resolved_by  text references "user"(id) on delete set null,
  resolved_at  timestamptz,
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now(),
  run_id       bigint references finance_recon_runs(id) on delete set null,
  version      int not null default 1
);
create index if not exists finance_exceptions_open on finance_exceptions (status, category);

insert into admin_sla (type, label, hours, active) values ('finance_refund', 'Refund review', 48, false) on conflict (type) do nothing;
