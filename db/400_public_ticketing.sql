-- Public ticketing (WordPress snippets 180/181/185/193/209: Sell Tickets, organiser dashboard, My Tickets, check-in).
-- Additive only. Builds on the admin portal's ticket tables (db/170): organisers sell through their own Stripe account
-- (Connect direct charges, the Tokunbo service fee as an application fee), buyers get QR tickets.
-- WordPress had no ticketed events, orders or organisers, so nothing is imported.
-- Rollback: drop function tickets_reserve_multi; drop the columns added below.

alter table event_organizers add column if not exists stripe_account text;
alter table event_organizers add column if not exists stripe_state text not null default 'none' check (stripe_state in ('none','started','review','ready'));
alter table event_organizers add column if not exists stripe_country text not null default '';
alter table event_organizers add column if not exists stripe_checked_at timestamptz;
alter table event_organizers add column if not exists notify_sales boolean not null default true;
create unique index if not exists event_organizers_user_uq on event_organizers (user_id) where user_id is not null and source = 'organiser';

alter table ticket_types add column if not exists description text not null default '';
alter table ticket_types add column if not exists sort int not null default 0;

alter table ticket_orders add column if not exists stripe_account text;
alter table ticket_orders add column if not exists access_key text not null default replace(gen_random_uuid()::text, '-', '');
alter table ticket_orders add column if not exists holder_names jsonb not null default '[]';
alter table ticket_orders add column if not exists checkout_session text;
alter table ticket_orders add column if not exists payment_intent text;
alter table ticket_orders add column if not exists refund_ref text;

alter table tickets add column if not exists checkin_method text not null default '';

-- Organisers can message their attendees up to 3 times a day.
create table if not exists event_attendee_messages (
  id          bigserial primary key,
  event_wp_id bigint not null references events(wp_id) on delete cascade,
  sent_by     text references "user"(id) on delete set null,
  subject     text not null,
  recipients  int not null default 0,
  created_at  timestamptz not null default now()
);

/**
 * Reserves several ticket types in one order (the public ticket box), with the same checks as tickets_reserve:
 * sales window, per-order limit, stock per type and the event capacity, under row locks. p_items is
 * [{"type": id, "qty": n}, ...]. A repeated idempotency key returns the same order.
 */
create or replace function tickets_reserve_multi(p_event bigint, p_items jsonb, p_idem text, p_buyer text, p_name text, p_email text, p_minutes int)
returns bigint language plpgsql as $$
declare it jsonb; t ticket_types; used int; ev_used int; cap int; oid bigint; total_q int := 0; sub int := 0; any_paid boolean := false; cur text := null;
begin
  select id into oid from ticket_orders where idem_key = p_idem;
  if oid is not null then return oid; end if;
  select capacity into cap from event_admin where event_wp_id = p_event for update;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into t from ticket_types where id = (it->>'type')::bigint and event_wp_id = p_event for update;
    if t.id is null then raise exception 'Unknown ticket type for this event'; end if;
    if not t.active or t.kind = 'complimentary' then raise exception '% is not on sale', t.name; end if;
    if (t.sales_opens_at is not null and now() < t.sales_opens_at) or (t.sales_closes_at is not null and now() > t.sales_closes_at) then
      raise exception '% is no longer on sale', t.name; end if;
    if (it->>'qty')::int < 1 or (it->>'qty')::int > t.per_order_limit then raise exception 'You can buy up to % % tickets per order', t.per_order_limit, t.name; end if;
    select coalesce(sum(i.qty), 0) into used from ticket_order_items i join ticket_orders o on o.id = i.order_id
      where i.ticket_type_id = t.id and (o.state = 'confirmed' or (o.state = 'reserved' and o.reserved_until > now()));
    if used + (it->>'qty')::int > t.quantity then raise exception 'Only % % tickets left', greatest(t.quantity - used, 0), t.name; end if;
    if cur is not null and cur <> t.currency then raise exception 'Mixed currencies'; end if;
    cur := t.currency; total_q := total_q + (it->>'qty')::int; sub := sub + t.price_minor * (it->>'qty')::int;
    if t.kind = 'paid' then any_paid := true; end if;
  end loop;
  if total_q = 0 then raise exception 'Choose at least one ticket'; end if;
  if cap is not null then
    select coalesce(sum(i.qty), 0) into ev_used from ticket_order_items i join ticket_orders o on o.id = i.order_id
      where o.event_wp_id = p_event and (o.state = 'confirmed' or (o.state = 'reserved' and o.reserved_until > now()));
    if ev_used + total_q > cap then raise exception 'Only % tickets left for this event', greatest(cap - ev_used, 0); end if;
  end if;
  insert into ticket_orders (event_wp_id, kind, buyer_user_id, buyer_name, buyer_email, state, payment_state, currency, subtotal_minor, total_minor, idem_key, reserved_until, created_by)
    values (p_event, case when any_paid then 'paid' else 'rsvp' end, p_buyer, p_name, p_email, 'reserved', case when any_paid then 'pending' else 'not_required' end,
      coalesce(cur, 'usd'), sub, sub, p_idem, now() + make_interval(mins => p_minutes), p_buyer)
    returning id into oid;
  insert into ticket_order_items (order_id, ticket_type_id, qty, unit_minor)
    select oid, (x->>'type')::bigint, (x->>'qty')::int, tt.price_minor from jsonb_array_elements(p_items) x join ticket_types tt on tt.id = (x->>'type')::bigint;
  return oid;
end $$;
