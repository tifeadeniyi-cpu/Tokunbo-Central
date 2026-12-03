import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, money, maskEmail } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, ORDER_STATE, PAY_LABEL, DELIVERY_LABEL, REFUND_LABEL, CHECKIN_RESULT, FEE_LABEL } from "@/lib/admin/events";
import { resendConfirmation, correctDelivery, requestRefund, decideRefund, voidTicket, checkIn, reverseCheckIn, expireReservations } from "./actions";
import { Scanner } from "./Scanner";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "’").replace(/&#8211;/g, "–");
const KIND: Record<string, string> = { paid: "Paid", rsvp: "Free RSVP", complimentary: "Complimentary" };
const DISPUTE: Record<string, [string, string]> = { none: ["No dispute", "muted"], open: ["Dispute open", "bad"], won: ["Dispute won", "ok"], lost: ["Dispute lost", "bad"] };

type Order = { id: number; event_wp_id: number; title: string; kind: string; buyer_name: string; buyer_email: string; state: string; payment_state: string; delivery_state: string; refund_state: string;
  dispute_state: string; currency: string; subtotal_minor: number; discount_minor: number; tax_minor: number; buyer_fee_minor: number; total_minor: number; platform_fee_minor: number;
  provider: string; provider_ref: string | null; reserved_until: string | null; created_at: string; confirmed_at: string | null; qty: number };

/** Buyer email is personal data: shown in full only to staff with attendee access. */
const shownEmail = (staff: Staff, e: string) => (e ? (can(staff, "attendees.view") ? e : maskEmail(e)) : "No email");

export async function Orders({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    kind: KIND[sp.kind ?? ""] ? sp.kind! : "", state: ORDER_STATE[sp.state ?? ""] ? sp.state! : "", pay: PAY_LABEL[sp.pay ?? ""] ? sp.pay! : "",
    refund: REFUND_LABEL[sp.refund ?? ""] ? sp.refund! : "", delivery: DELIVERY_LABEL[sp.delivery ?? ""] ? sp.delivery! : "", event: /^\d{1,12}$/.test(sp.event ?? "") ? sp.event! : "",
  };
  const pii = can(staff, "attendees.view");
  const rows = (await sql`select o.*, e.title, coalesce((select sum(qty) from ticket_order_items i where i.order_id = o.id), 0)::int qty
    from ticket_orders o join events e on e.wp_id = o.event_wp_id
    where (${q} = '' or o.id::text = ${q} or e.title ilike ${like} or (${pii} and (o.buyer_name ilike ${like} or o.buyer_email ilike ${like})) or coalesce(o.provider_ref, '') = ${q})
      and (${f.kind} = '' or o.kind = ${f.kind}) and (${f.state} = '' or o.state = ${f.state}) and (${f.pay} = '' or o.payment_state = ${f.pay})
      and (${f.refund} = '' or o.refund_state = ${f.refund}) and (${f.delivery} = '' or o.delivery_state = ${f.delivery}) and (${f.event} = '' or o.event_wp_id::text = ${f.event})
    order by o.created_at desc, o.id desc limit ${PER + 1} offset ${(page - 1) * PER}`) as Order[];
  const [held] = (await sql`select count(*)::int n from ticket_orders where state = 'reserved' and reserved_until <= now()`) as { n: number }[];
  const filtered = q || f.kind || f.state || f.pay || f.refund || f.delivery || f.event;
  const shown = rows.slice(0, PER);
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="orders" />
        {f.event && <input type="hidden" name="event" value={f.event} />}
        <input type="search" name="q" defaultValue={q} placeholder={pii ? "Order ID, event, buyer or payment reference" : "Order ID, event or payment reference"} aria-label="Search orders" />
        <select name="kind" defaultValue={f.kind} aria-label="Order type"><option value="">Any type</option>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="state" defaultValue={f.state} aria-label="Order status"><option value="">Any order status</option>{Object.entries(ORDER_STATE).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="pay" defaultValue={f.pay} aria-label="Payment"><option value="">Any payment</option>{Object.entries(PAY_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="delivery" defaultValue={f.delivery} aria-label="Confirmation delivery"><option value="">Any delivery</option>{Object.entries(DELIVERY_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="refund" defaultValue={f.refund} aria-label="Refund"><option value="">Any refund</option>{Object.entries(REFUND_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, { tab: "orders" })}>Clear</a>}
      </form>
      {f.event && <p className="small">Showing orders for event #{f.event}. <a href={link(BASE, sp, { event: undefined })}>Show all events</a></p>}
      {held!.n > 0 && can(staff, "tickets.manage") && (
        <div className="banner small">{held!.n} checkout reservation{held!.n === 1 ? " has" : "s have"} expired but still hold inventory until released.
          <form action={expireReservations} style={{ display: "inline" }}><input type="hidden" name="return" value={link(BASE, sp)} /> <button className="btn-a ghost sm">Release now</button></form></div>
      )}
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No orders match these filters." : "No ticket orders yet."}</b>{filtered ? <a href={link(BASE, { tab: "orders" })}>Clear filters</a> : "Orders appear when native tickets or RSVPs are issued. External-link sales are never recorded here."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Order</th><th>Event</th><th>Buyer</th><th className="num">Tickets</th><th className="num">Total</th><th>Order</th><th>Payment</th><th>Confirmation</th><th>Refund</th></tr></thead>
          <tbody>{shown.map((o) => (
            <tr key={o.id} className={sp.open === String(o.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(o.id) })}>#{o.id}</a><span className="sub">{KIND[o.kind]} · {day(o.created_at)}</span></td>
              <td>{strip(o.title).slice(0, 60)}<span className="sub">#{o.event_wp_id}</span></td>
              <td>{o.buyer_name || "—"}<span className="sub">{shownEmail(staff, o.buyer_email)}</span></td>
              <td className="num">{o.qty}</td>
              <td className="num">{o.kind === "paid" ? money(o.total_minor, o.currency) : <span className="muted">Free</span>}</td>
              <td><Pill v={ORDER_STATE[o.state]} /></td>
              <td><Pill v={PAY_LABEL[o.payment_state]} /></td>
              <td><Pill v={DELIVERY_LABEL[o.delivery_state]} /></td>
              <td>{o.refund_state === "none" ? <span className="muted">—</span> : <Pill v={REFUND_LABEL[o.refund_state]} />}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

export async function OrderPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [o] = /^\d{1,12}$/.test(id) ? ((await sql`select o.*, e.title, e.timezone, coalesce((select sum(qty) from ticket_order_items i where i.order_id = o.id), 0)::int qty
    from ticket_orders o join events e on e.wp_id = o.event_wp_id where o.id = ${id}`) as (Order & { timezone: string | null })[]) : [];
  if (!o) return <aside className="panel drawer"><div className="empty"><b>Order not found.</b><a href={close}>Close</a></div></aside>;
  const [items, tickets, refunds] = await Promise.all([
    sql`select i.qty, i.unit_minor, t.name, t.kind from ticket_order_items i join ticket_types t on t.id = i.ticket_type_id where i.order_id = ${o.id} order by t.id` as unknown as Promise<{ qty: number; unit_minor: number; name: string; kind: string }[]>,
    sql`select k.id, k.seq, k.holder_name, right(k.credential, 4) hint, k.status, k.checked_in_at, t.name type from tickets k join ticket_types t on t.id = k.ticket_type_id where k.order_id = ${o.id} order by k.ticket_type_id, k.seq` as unknown as Promise<{ id: number; seq: number; holder_name: string; hint: string; status: string; checked_in_at: string | null; type: string }[]>,
    sql`select r.*, u.name requester, d.name decider from event_refunds r left join "user" u on u.id = r.requested_by left join "user" d on d.id = r.decided_by where r.order_id = ${o.id} order by r.created_at desc` as unknown as Promise<{ id: number; amount_minor: number; currency: string; reason: string; status: string; provider_ref: string; requester: string | null; decider: string | null; created_at: string }[]>,
  ]);
  const here = link(BASE, sp);
  const H = () => <><input type="hidden" name="order" value={o.id} /><input type="hidden" name="return" value={here} /></>;
  const pii = can(staff, "attendees.view");
  const open = refunds.some((r) => ["requested", "approved"].includes(r.status));
  return (
    <aside className="panel drawer" aria-label="Order details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">{KIND[o.kind]} order · {when(o.created_at)}</div>
          <h2>Order #{o.id}</h2>
          <div className="muted small"><a href={link(BASE, {}, { open: String(o.event_wp_id) })}>{strip(o.title)}</a></div>
          <div className="states"><Pill v={ORDER_STATE[o.state]} /><Pill v={PAY_LABEL[o.payment_state]} /><Pill v={DELIVERY_LABEL[o.delivery_state]} /><Pill v={REFUND_LABEL[o.refund_state]} />{o.dispute_state !== "none" && <Pill v={DISPUTE[o.dispute_state]} />}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <dl className="kv">
        <dt>Buyer</dt><dd>{o.buyer_name || "—"}<span className="sub">{shownEmail(staff, o.buyer_email)}</span></dd>
        {o.state === "reserved" && <><dt>Reserved until</dt><dd>{when(o.reserved_until)}</dd></>}
        {o.confirmed_at && <><dt>Confirmed</dt><dd>{when(o.confirmed_at)}</dd></>}
        {o.kind === "paid" && <><dt>Payment reference</dt><dd>{o.provider_ref ? <><code>{o.provider_ref}</code> <span className="muted">({o.provider || "provider"})</span></> : <span className="muted">None yet</span>}</dd></>}
      </dl>
      <h3>Items</h3>
      <ul className="list">{items.map((i, n) => <li key={n}><span className="grow"><b>{i.qty} × {i.name}</b><span>{KIND[i.kind === "free" ? "rsvp" : i.kind] ?? i.kind}</span></span><b>{i.unit_minor ? money(i.unit_minor * i.qty, o.currency) : "—"}</b></li>)}</ul>
      {o.kind === "paid" && (
        <dl className="kv">
          <dt>Subtotal</dt><dd>{money(o.subtotal_minor, o.currency)}</dd>
          {o.discount_minor > 0 && <><dt>Discount</dt><dd>−{money(o.discount_minor, o.currency)}</dd></>}
          {o.tax_minor > 0 && <><dt>Tax</dt><dd>{money(o.tax_minor, o.currency)}</dd></>}
          {o.buyer_fee_minor > 0 && <><dt>Booking fee paid by buyer</dt><dd>{money(o.buyer_fee_minor, o.currency)}</dd></>}
          <dt>Buyer paid</dt><dd><b>{money(o.total_minor, o.currency)}</b></dd>
          <dt>Platform fee (our revenue)</dt><dd>{money(o.platform_fee_minor, o.currency)}</dd>
          <dt>Organizer share</dt><dd>{money(o.total_minor - o.platform_fee_minor - o.tax_minor, o.currency)} <span className="muted">(owed to the organizer, not platform revenue)</span></dd>
        </dl>
      )}
      <h3>Tickets ({tickets.length})</h3>
      {tickets.length === 0 ? <p className="muted small">{o.state === "reserved" ? "Tickets are issued when the order is confirmed." : "No tickets issued."}</p> : (
        <ul className="list">{tickets.map((t) => (
          <li key={t.id}><span className="grow"><b>{t.type} #{t.seq}</b><span>{t.holder_name || "No holder name"} · code ending {t.hint}{t.checked_in_at ? ` · checked in ${when(t.checked_in_at)}` : ""}</span></span>
            <span className={`pill ${t.status === "valid" ? "ok" : "bad"}`}>{t.status === "valid" ? "Valid" : t.status === "refunded" ? "Refunded" : "Cancelled"}</span>
            {can(staff, "checkin.manage") && t.checked_in_at && (
              <details className="more"><summary>Reverse check-in</summary><form action={reverseCheckIn}><input type="hidden" name="ticket" value={t.id} /><input type="hidden" name="return" value={here} />
                <input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" /> <button className="btn-a ghost sm">Reverse</button></form></details>
            )}
            {can(staff, "tickets.manage") && o.kind !== "paid" && t.status === "valid" && (
              <details className="more"><summary>Cancel ticket</summary><form action={voidTicket}><input type="hidden" name="ticket" value={t.id} /><input type="hidden" name="return" value={here} />
                <input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" /> <button className="btn-a wine sm">Cancel ticket</button></form></details>
            )}
          </li>
        ))}</ul>
      )}
      <p className="small muted">Full ticket codes are never shown here; they go only to the buyer. Check-in staff scan them at the door.</p>
      {pii && o.state === "confirmed" && (
        <>
          <h3>Confirmation</h3>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            <form action={resendConfirmation}><H /><input type="hidden" name="nonce" value={randomUUID()} /><button className="btn-a ghost sm"><Icon name="send" size={14} /> {o.delivery_state === "not_sent" ? "Send confirmation" : "Resend confirmation"}</button></form>
          </div>
          <details className="more"><summary>Correct the delivery email</summary>
            <form action={correctDelivery}><H />
              <div className="field"><label htmlFor="ce">Correct email</label><input id="ce" name="email" type="email" required maxLength={200} /></div>
              <div className="field"><label htmlFor="cr">How was it confirmed?</label><input id="cr" name="reason" required minLength={5} maxLength={500} /></div>
              <button className="btn-a ghost sm">Correct email</button></form></details>
        </>
      )}
      <h3>Refunds</h3>
      {refunds.length === 0 ? <p className="muted small">No refund requests.</p> : <ul className="list">{refunds.map((r) => <li key={r.id}><span className="grow"><b>{money(r.amount_minor, r.currency)} · {r.status}</b><span>“{r.reason}” · requested by {r.requester ?? "staff"} {day(r.created_at)}{r.decider ? ` · decided by ${r.decider}` : ""}{r.provider_ref ? ` · ${r.provider_ref}` : ""}</span></span><a href={link(BASE, {}, { tab: "refunds" })}>Refund queue</a></li>)}</ul>}
      {pii && o.kind === "paid" && o.payment_state === "paid" && !open && (
        <details className="more"><summary>Request a refund</summary>
          <form action={requestRefund}><H />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="ra">Amount ({o.currency.toUpperCase()})</label><input id="ra" name="amount" inputMode="decimal" required defaultValue={(o.total_minor / 100).toFixed(2)} /></div>
              <div className="field"><label htmlFor="rr">Reason and policy</label><input id="rr" name="reason" required minLength={5} maxLength={1000} /></div>
            </div>
            <button className="btn-a ghost sm">Request refund</button><p className="small muted">A request moves no money. Finance approves it, makes the refund in Stripe and records the refund id.</p></form></details>
      )}
      {o.kind === "paid" && o.payment_state !== "paid" && <p className="small muted">{o.payment_state === "pending" ? "Payment hasn't been confirmed, so there's nothing to refund." : o.payment_state === "failed" ? "The payment failed; no money was taken." : ""}</p>}
      <h3>History</h3>
      <RecordTimeline type="event" id={String(o.event_wp_id)} />
    </aside>
  );
}

export async function CheckIn({ sp, staff }: { sp: SP; staff: Staff }) {
  const events = (await sql`select e.wp_id, e.title, e.starts_at from events e join event_admin a on a.event_wp_id = e.wp_id
    where a.ticketing_mode in ('native','rsvp') and coalesce(a.lifecycle, 'scheduled') <> 'cancelled' and e.starts_at > now() - interval '2 days' order by e.starts_at limit 100`) as { wp_id: number; title: string; starts_at: string }[];
  const ev = /^\d{1,12}$/.test(sp.event ?? "") ? sp.event! : events[0] ? String(events[0].wp_id) : "";
  if (!events.length && !ev) return <div className="empty"><b>No events with native tickets or RSVPs in the next days.</b>Check-in is for tickets issued here. External-link events keep attendance on the organizer&apos;s ticketing site.</div>;
  const result = CHECKIN_RESULT[sp.r ?? ""];
  const [t] = sp.t && /^\d{1,12}$/.test(sp.t) ? ((await sql`select k.holder_name, k.checked_in_at, ty.name type, k.order_id from tickets k join ticket_types ty on ty.id = k.ticket_type_id where k.id = ${sp.t}`) as { holder_name: string; checked_in_at: string | null; type: string; order_id: number }[]) : [];
  const [s] = (await sql`select count(*) filter (where status = 'valid')::int valid, count(*) filter (where checked_in_at is not null)::int arrived from tickets where event_wp_id = ${ev || null}`) as { valid: number; arrived: number }[];
  const recent = (await sql`select c.result, c.code_hint, c.created_at, c.reason, k.holder_name, u.name staff from ticket_checkins c left join tickets k on k.id = c.ticket_id left join "user" u on u.id = c.created_by
    where c.event_wp_id = ${ev || null} order by c.created_at desc limit 15`) as { result: string; code_hint: string; created_at: string; reason: string; holder_name: string | null; staff: string | null }[];
  const pii = can(staff, "attendees.view");
  const q = (sp.q ?? "").trim().slice(0, 80);
  const attendees = pii ? ((await sql`select k.id, k.holder_name, k.status, k.checked_in_at, ty.name type, o.id order_id, right(k.credential, 4) hint from tickets k
      join ticket_types ty on ty.id = k.ticket_type_id join ticket_orders o on o.id = k.order_id
      where k.event_wp_id = ${ev || null} and (${q} = '' or k.holder_name ilike ${`%${q}%`} or o.buyer_name ilike ${`%${q}%`} or o.id::text = ${q})
      order by k.holder_name, k.id limit 100`) as { id: number; holder_name: string; status: string; checked_in_at: string | null; type: string; order_id: number; hint: string }[]) : [];
  const here = link(BASE, { tab: "checkin", event: ev });
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="checkin" />
        <select name="event" defaultValue={ev} aria-label="Event">{events.map((e) => <option key={e.wp_id} value={e.wp_id}>{strip(e.title).slice(0, 60)} · {day(e.starts_at)}</option>)}{ev && !events.some((e) => String(e.wp_id) === ev) && <option value={ev}>Event #{ev}</option>}</select>
        <button className="btn-a ghost">Switch event</button>
      </form>
      <section className="grid g3" aria-label="Check-in totals">
        <div className="panel kpi"><span><span className="lbl">Valid tickets</span><span className="val">{s!.valid}</span></span></div>
        <div className="panel kpi"><span><span className="lbl">Checked in</span><span className="val">{s!.arrived}</span></span></div>
        <div className="panel kpi"><span><span className="lbl">Not yet arrived</span><span className="val">{Math.max(0, s!.valid - s!.arrived)}</span></span></div>
      </section>
      <div className="panel" style={{ marginTop: 12 }}>
        <h3 style={{ marginTop: 0 }}>Scan or type a ticket code</h3>
        <form action={checkIn} className="filters" id="checkin-form" style={{ margin: 0 }}>
          <input type="hidden" name="event" value={ev} /><input type="hidden" name="return" value={here} />
          <input name="code" id="checkin-code" required autoFocus autoComplete="off" placeholder="Ticket code or scanned link" aria-label="Ticket code" style={{ minWidth: 260 }} />
          <button className="btn-a"><Icon name="check" size={16} /> Check in</button>
          <Scanner input="checkin-code" form="checkin-form" />
        </form>
        <p className="small muted">The server checks every code: right event, still valid, inside its validity window, not already used. Two scanners can&apos;t admit the same ticket. Needs a connection; there&apos;s no offline mode.</p>
        {result && (
          <div className={`banner ${result[1] === "ok" ? "info" : result[1] === "bad" ? "bad" : ""}`} role="status" style={{ fontSize: 18 }}>
            <b>{result[0]}</b>{t ? <> · {t.holder_name || "No holder name"} · {t.type}{sp.r === "already" && t.checked_in_at ? ` · first admitted ${when(t.checked_in_at)}` : ""}</> : null}
          </div>
        )}
      </div>
      <h3>Recent scans</h3>
      {recent.length === 0 ? <p className="muted small">No scans yet for this event.</p> : <ul className="list">{recent.map((r, i) => <li key={i}><span className="grow"><b>{CHECKIN_RESULT[r.result]?.[0] ?? r.result}</b><span>{r.holder_name ?? "Unknown code"}{r.code_hint ? ` · …${r.code_hint}` : ""} · {r.staff ?? "staff"}{r.reason ? ` · “${r.reason}”` : ""}</span></span><span className="muted small">{when(r.created_at)}</span></li>)}</ul>}
      {pii ? (
        <>
          <h3>Attendees</h3>
          <form className="filters" method="get"><input type="hidden" name="tab" value="checkin" /><input type="hidden" name="event" value={ev} />
            <input type="search" name="q" defaultValue={q} placeholder="Holder, buyer or order ID" aria-label="Search attendees" /><button className="btn-a ghost">Search</button></form>
          {attendees.length === 0 ? <p className="muted small">No tickets{q ? " match" : " issued yet"}.</p> : (
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Holder</th><th>Type</th><th>Order</th><th>Status</th><th>Arrived</th></tr></thead>
              <tbody>{attendees.map((a) => <tr key={a.id}><td>{a.holder_name || "—"}<span className="sub">code …{a.hint}</span></td><td>{a.type}</td><td><a href={link(BASE, {}, { tab: "orders", open: String(a.order_id) })}>#{a.order_id}</a></td>
                <td><span className={`pill ${a.status === "valid" ? "ok" : "bad"}`}>{a.status}</span></td><td>{a.checked_in_at ? when(a.checked_in_at) : <span className="muted">—</span>}</td></tr>)}</tbody></table></div>
          )}
        </>
      ) : <p className="small muted">Attendee names are visible to staff with attendee access. Check-in works without it.</p>}
    </>
  );
}

export async function Refunds({ sp, staff }: { sp: SP; staff: Staff }) {
  const status = ["requested", "approved", "rejected", "recorded", "all"].includes(sp.status ?? "") ? sp.status! : "open";
  const rows = (await sql`select r.*, o.event_wp_id, o.total_minor, o.buyer_name, o.provider_ref pay_ref, e.title, u.name requester, d.name decider
    from event_refunds r join ticket_orders o on o.id = r.order_id join events e on e.wp_id = o.event_wp_id left join "user" u on u.id = r.requested_by left join "user" d on d.id = r.decided_by
    where (${status} = 'all' or (${status} = 'open' and r.status in ('requested','approved')) or r.status = ${status})
    order by r.created_at desc limit 100`) as { id: number; order_id: number; amount_minor: number; currency: string; reason: string; policy_version: number; status: string; provider_ref: string; requested_by: string | null;
      created_at: string; event_wp_id: number; total_minor: number; buyer_name: string; pay_ref: string | null; title: string; requester: string | null; decider: string | null }[];
  const fees = (await sql`select e.wp_id, e.title, a.listing_fee_payment, a.status_reason, a.updated_at from event_admin a join events e on e.wp_id = a.event_wp_id where a.listing_fee_state = 'refund_due' order by a.updated_at`) as { wp_id: number; title: string; listing_fee_payment: number | null; status_reason: string; updated_at: string }[];
  const fin = can(staff, "finance.refund");
  const here = link(BASE, sp);
  return (
    <>
      <p className="small muted">Ticket refunds move through: requested → approved by Finance (a different person from the requester) → made in Stripe → recorded here with the Stripe refund id. Approval alone moves no money, and tickets become invalid only when a full refund is recorded.{fin ? "" : " You can view this queue; Finance decides."}</p>
      <nav className="seg" aria-label="Refund status" style={{ marginBottom: 10 }}>
        {[["open", "Open"], ["requested", "Requested"], ["approved", "Approved, not recorded"], ["recorded", "Recorded"], ["rejected", "Rejected"], ["all", "All"]].map(([k, l]) => <a key={k} href={link(BASE, { tab: "refunds", status: k === "open" ? undefined : k })} aria-current={status === k ? "page" : undefined}>{l}</a>)}
      </nav>
      {rows.length === 0 ? <div className="empty"><b>No {status === "all" ? "" : status === "open" ? "open " : `${status} `}ticket refunds.</b>Refund requests start from an order&apos;s detail panel or from cancelling an event.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Refund</th><th>Order &amp; event</th><th className="num">Amount</th><th>Reason</th><th>Status</th><th>Decision</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><b>#{r.id}</b><span className="sub">{day(r.created_at)} · {r.requester ?? "system"}</span></td>
              <td><a href={link(BASE, {}, { tab: "orders", open: String(r.order_id) })}>Order #{r.order_id}</a><span className="sub">{strip(r.title).slice(0, 50)} · {r.buyer_name || "—"}</span></td>
              <td className="num">{money(r.amount_minor, r.currency)}<span className="sub">of {money(r.total_minor, r.currency)}</span></td>
              <td className="small">{r.reason}<span className="sub">Policy version {r.policy_version}</span></td>
              <td><span className={`pill ${r.status === "recorded" ? "ok" : r.status === "rejected" ? "muted" : "warn"}`}>{r.status === "approved" ? "Approved, not recorded" : r.status}</span>{r.provider_ref && <span className="sub"><code>{r.provider_ref}</code></span>}{r.decider && <span className="sub">by {r.decider}</span>}</td>
              <td className="nowrap">
                {fin && r.status === "requested" && (r.requested_by === staff.id ? <span className="small muted">Someone else must decide</span> : (
                  <form action={decideRefund} className="row-actions" style={{ margin: 0 }}><input type="hidden" name="refund" value={r.id} /><input type="hidden" name="return" value={here} />
                    <button className="btn-a sm" name="op" value="approve">Approve</button><button className="btn-a ghost sm" name="op" value="reject">Reject</button></form>
                ))}
                {fin && r.status === "approved" && (
                  <form action={decideRefund} className="filters" style={{ margin: 0 }}><input type="hidden" name="refund" value={r.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="record" />
                    <input name="ref" required pattern="(re|pyr)_[A-Za-z0-9]+" placeholder="re_…" aria-label="Stripe refund id" style={{ width: 130 }} /><button className="btn-a sm">Record</button></form>
                )}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <h3>Listing fee refunds due</h3>
      <p className="small muted">An event submission rejected after its listing fee was paid. Make the refund in Stripe, then set the event&apos;s listing fee to “Refund recorded” from its panel.</p>
      {fees.length === 0 ? <p className="muted small">None due.</p> : <ul className="list">{fees.map((f) => <li key={f.wp_id}><span className="grow"><a href={link(BASE, {}, { open: String(f.wp_id) })}><b>{strip(f.title)}</b></a><span>{FEE_LABEL.refund_due![0]} · {f.status_reason || "No reason recorded"} · since {day(f.updated_at)}{f.listing_fee_payment ? ` · payment #${f.listing_fee_payment}` : ""}</span></span></li>)}</ul>}
    </>
  );
}
