import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { money } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { BASE } from "@/lib/admin/events";
import { EventsList, EventPanel, EventForm } from "./events-list";
import { Orders, OrderPanel, CheckIn, Refunds } from "./tickets";
import { Organizers, OrganizerPanel } from "./organizers";
import { Imports } from "./imports";

export const metadata: Metadata = { title: "Events & Tickets" };
type SP = Record<string, string | undefined>;
const TABS: [string, string][] = [["events", "Events"], ["organizers", "Organizers"], ["orders", "Ticket Orders"], ["checkin", "Attendees & Check-in"], ["refunds", "Refunds"], ["imports", "Imports"]];

export default async function Events({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("events.view", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "events";
  const [k] = (await sql`select
      (select count(*)::int from events e left join event_admin a on a.event_wp_id = e.wp_id
        where coalesce(a.publication, case when e.status = 'publish' then 'published' end) = 'published' and coalesce(a.lifecycle, 'scheduled') <> 'cancelled' and e.starts_at >= now()) upcoming,
      (select count(*)::int from events e left join event_admin a on a.event_wp_id = e.wp_id where e.starts_at >= now() and coalesce(a.ticketing_mode, case when e.website <> '' then 'external' else 'none' end) = 'external') upcoming_external,
      (select count(*)::int from event_admin where publication = 'in_review') review,
      (select count(*)::int from event_admin where publication = 'changes_requested') changes,
      (select count(*)::int from tickets k join ticket_orders o on o.id = k.order_id where o.kind = 'paid' and o.state = 'confirmed' and k.status = 'valid' and o.confirmed_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') sold_month,
      (select count(*)::int from tickets k join ticket_orders o on o.id = k.order_id where o.kind = 'rsvp' and o.state = 'confirmed' and k.status = 'valid' and o.confirmed_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') rsvps_month,
      (select count(*)::int from tickets k join ticket_orders o on o.id = k.order_id where o.kind = 'complimentary' and k.status = 'valid' and o.confirmed_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') comps_month,
      (select count(*)::int from event_refunds where status in ('requested','approved')) refunds_open,
      (select count(*)::int from event_admin where listing_fee_state = 'refund_due') fee_refunds,
      (select count(*)::int from event_organizers) organizers,
      (select count(*)::int from ticket_orders) orders,
      (select count(*)::int from event_import_batches where status in ('uploaded','validated','processing')) imports_open`) as Record<"upcoming" | "upcoming_external" | "review" | "changes" | "sold_month" | "rsvps_month" | "comps_month" | "refunds_open" | "fee_refunds" | "organizers" | "orders" | "imports_open", number>[];
  const fees = (await sql`select currency, sum(platform_fee_minor)::bigint fee, sum(total_minor)::bigint gross from ticket_orders
    where kind = 'paid' and state = 'confirmed' and payment_state in ('paid','partially_refunded') and confirmed_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC' group by currency`) as { currency: string; fee: number; gross: number }[];
  const open = sp.open && /^[0-9A-Za-z_-]{1,64}$/.test(sp.open) ? sp.open : null;
  const formOpen = (sp.new === "event" || Boolean(sp.edit)) && can(staff, "events.edit");
  const panel = formOpen || (open && ["events", "orders", "organizers"].includes(tab));
  const expanded = sp.expand === "1" && panel;
  const badge: Record<string, number> = { organizers: k!.organizers, orders: k!.orders, refunds: k!.refunds_open + k!.fee_refunds, imports: k!.imports_open };

  return (
    <>
      <div className="adm-head">
        <div><h1>Events &amp; Tickets</h1><p>Manage events, ticketing and community experiences.</p></div>
        <div className="actions">
          {can(staff, "events.import") && <a className="btn-a ghost" href={link(BASE, {}, { tab: "imports" })}><Icon name="upload" size={18} /> Import Events</a>}
          {can(staff, "events.edit") && <a className="btn-a" href={link(BASE, { tab: sp.tab }, { new: "event" })}><Icon name="plus" size={18} /> Create Event</a>}
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="banner info small"><Icon name="alert" size={16} /> <span>The public events pages and any ticket checkout still run on WordPress. All {k!.upcoming_external} upcoming events with a ticket link are external referrals: their sales are <b>not tracked</b> and never counted here as Tokunbo tickets or revenue. Native tickets and RSVPs issued from this page are real records; paid native checkout needs Stripe on the new app.</span></div>
      <section className="grid g4" aria-label="Events summary">
        <a className="panel kpi" href={link(BASE, {}, { when: "upcoming", pub: "published" })}><span className="ico"><Icon name="calendar" /></span><span><span className="lbl">Upcoming Events</span><span className="val">{k!.upcoming}</span><span className="sub">Published, not cancelled, starting from now · {k!.upcoming_external} use an external ticket link</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { pub: "in_review" })}><span className="ico"><Icon name="inbox" /></span><span><span className="lbl">Awaiting Review</span><span className="val">{k!.review}</span><span className="sub">Submitted for review · {k!.changes} waiting on the organizer for changes</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "orders", kind: "paid" })}><span className="ico"><Icon name="card" /></span><span><span className="lbl">Native Tickets Sold</span><span className="val">{k!.sold_month}</span><span className="sub">Valid paid tickets this month (UTC) · {k!.rsvps_month} free RSVPs and {k!.comps_month} complimentary counted separately · external sales not tracked</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "orders", kind: "paid" })}><span className="ico"><Icon name="money" /></span><span><span className="lbl">Platform Fees</span><span className="val">{fees.length === 0 ? money(0) : fees.length === 1 ? money(fees[0]!.fee, fees[0]!.currency) : `${fees.length} currencies`}</span><span className="sub">{fees.length > 1 ? fees.map((f) => money(f.fee, f.currency)).join(" · ") + " · " : ""}Our fee on native ticket orders this month (UTC), not the ticket value. Organizer funds excluded</span></span></a>
      </section>

      <div className={panel && !expanded ? "split" : ""}>
        {!expanded && (
          <section className="panel" data-autoopen>
            <nav className="tabs" aria-label="Events sections">
              {TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "events" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}{badge[key] ? <b>{badge[key]}</b> : null}</a>)}
            </nav>
            {tab === "events" ? <EventsList sp={sp} staff={staff} />
              : tab === "organizers" ? <Organizers sp={sp} staff={staff} />
              : tab === "orders" ? <Orders sp={sp} staff={staff} />
              : tab === "checkin" ? <CheckIn sp={sp} staff={staff} />
              : tab === "refunds" ? <Refunds sp={sp} staff={staff} />
              : <Imports sp={sp} staff={staff} />}
          </section>
        )}
        {formOpen ? <EventForm sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "events" ? <EventPanel id={open} sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "orders" ? <OrderPanel id={open} sp={sp} staff={staff} />
          : open && tab === "organizers" ? <OrganizerPanel id={open} sp={sp} staff={staff} />
          : null}
      </div>
    </>
  );
}
