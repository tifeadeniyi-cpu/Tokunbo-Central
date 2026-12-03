import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, money, maskEmail, initials } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { ZONES, zonedLabel, utcToZonedInput } from "@/lib/admin/tz";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, BOOKING, PAYMENT, REFUND, MODE, OPEN_BOOKING, NEXT, BOOKING_COLS, BOOKING_FROM, type Booking } from "@/lib/admin/gigs";
import { updateBooking, openCase, requestRefund, decideRefund, gigNote } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function Bookings({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "bookings.manage") && !can(staff, "bookings.finance") && !can(staff, "bookings.disputes")) return <div className="empty"><b>Bookings need the Manage Bookings permission.</b>Ask an owner to grant it under Settings → Team &amp; roles.</div>;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    status: sp.status === "open" || Object.keys(BOOKING).includes(sp.status ?? "") ? sp.status! : "", pay: Object.keys(PAYMENT).includes(sp.pay ?? "") ? sp.pay! : "",
    cat: (sp.cat ?? "").slice(0, 80), loc: (sp.loc ?? "").slice(0, 80), from: DATE.test(sp.from ?? "") ? sp.from! : "", to: DATE.test(sp.to ?? "") ? sp.to! : "",
    owner: sp.owner === "me" || sp.owner === "none" ? sp.owner : "",
  };
  const [cats, rows] = await Promise.all([
    sql`select category, count(*)::int n from gigs where category <> '' group by 1 order by 2 desc limit 40` as unknown as Promise<{ category: string; n: number }[]>,
    sql`select ${BOOKING_COLS} from ${BOOKING_FROM}
      where (${f.status} = '' or (${f.status} = 'open' and b.status = any(${OPEN_BOOKING})) or b.status = ${f.status}) and (${f.pay} = '' or b.payment_state = ${f.pay})
        and (${f.cat} = '' or g.category = ${f.cat}) and (${f.loc} = '' or b.location ilike ${`%${f.loc}%`}) and (${f.from} = '' or b.service_at >= ${f.from || "1970-01-01"}::date)
        and (${f.to} = '' or b.service_at < ${f.to || "1970-01-01"}::date + 1) and (${f.owner} = '' or (${f.owner} = 'me' and b.assignee_id = ${staff.id}) or (${f.owner} = 'none' and b.assignee_id is null))
        and (${q} = '' or b.id::text = ${q} or coalesce(g.title, '') ilike ${like} or coalesce(b.service_snapshot->>'title', '') ilike ${like} or coalesce(pu.name, '') ilike ${like} or coalesce(bu.name, b.buyer_name) ilike ${like})
      order by (b.status = any(${OPEN_BOOKING})) desc, b.service_at nulls last, b.created_at desc limit ${PER + 1} offset ${(page - 1) * PER}` as unknown as Promise<Booking[]>,
  ]);
  const shown = rows.slice(0, PER);
  const filtered = q || Object.values(f).some(Boolean);
  return (
    <>
      <form className="filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Service, buyer, provider or booking ID" aria-label="Search bookings" />
        <select name="status" defaultValue={f.status} aria-label="Booking status"><option value="">Any booking status</option><option value="open">Open (not finished)</option>{Object.entries(BOOKING).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="pay" defaultValue={f.pay} aria-label="Payment status"><option value="">Any payment status</option>{Object.entries(PAYMENT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="cat" defaultValue={f.cat} aria-label="Category"><option value="">Any category</option>{cats.map((c) => <option key={c.category} value={c.category}>{c.category} ({c.n})</option>)}</select>
        <input name="loc" defaultValue={f.loc} placeholder="Country or location" aria-label="Location" />
        <input type="date" name="from" defaultValue={f.from} aria-label="Service from" />
        <input type="date" name="to" defaultValue={f.to} aria-label="Service to" />
        <select name="owner" defaultValue={f.owner} aria-label="Support owner"><option value="">Any support owner</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={BASE}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No bookings match these filters." : "No bookings yet."}</b>{filtered ? <a href={BASE}>Clear filters</a> : "Gig bookings made on WordPress appear here once they're copied over; none existed at the last export."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Booking</th><th>Provider</th><th>Service date</th><th className="num">Amount</th><th>Status</th></tr></thead>
          <tbody>{shown.map((b) => (
            <tr key={b.id} className={sp.open === String(b.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(b.id) })}>{b.gig_title ?? String(b.service_snapshot.title ?? "Gig booking")}</a><span className="sub">#{b.id} · buyer {b.buyer ?? b.buyer_name ?? "—"}</span></td>
              <td><span className="avatar sm" aria-hidden="true">{initials(b.provider_name ?? "?")}</span> {b.provider_name ?? "Provider"}</td>
              <td className="nowrap">{b.service_at ? day(b.service_at) : <span className="muted">Not set</span>}<span className="sub">{b.remote ? "Remote" : b.location || "In person"}</span></td>
              <td className="num">{money(b.total_minor, b.currency)}</td>
              <td><Pill v={BOOKING[b.status]} /><span className="sub">{PAYMENT[b.payment_state]?.[0]}{b.open_cases ? ` · ${b.open_cases} open case` : ""}</span></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
      <p className="small muted">Amounts stay in each booking&apos;s own currency; nothing here adds different currencies together.</p>
    </>
  );
}

export async function BookingPanel({ id, sp, staff, expanded }: { id: string; sp: SP; staff: Staff; expanded: boolean }) {
  const close = link(BASE, sp, { open: undefined, btab: undefined, expand: undefined });
  const [b] = (await sql`select ${BOOKING_COLS} from ${BOOKING_FROM} where b.id = ${id}`) as Booking[];
  if (!b) return <aside className="panel drawer"><div className="empty"><b>Booking not found.</b><a href={close}>Close</a></div></aside>;
  const btab = ["payment", "messages", "activity"].includes(sp.btab ?? "") ? sp.btab! : "overview";
  const here = link(BASE, sp);
  const fin = can(staff, "bookings.finance") || can(staff, "finance.refund");
  const pii = can(staff, "members.pii");
  const [events, refunds, cases, msgs] = await Promise.all([
    sql`select e.kind, e.note, e.created_at, u.name from gig_booking_events e left join "user" u on u.id = e.created_by where e.booking_id = ${b.id} order by e.created_at` as unknown as Promise<{ kind: string; note: string; created_at: string; name: string | null }[]>,
    sql`select r.*, u.name requester from gig_refunds r left join "user" u on u.id = r.requested_by where r.booking_id = ${b.id} order by r.created_at desc` as unknown as Promise<{ id: number; amount_minor: number; currency: string; reason: string; status: string; provider_ref: string; failure: string; requested_by: string | null; requester: string | null; created_at: string }[]>,
    sql`select id, kind, status, created_at from gig_cases where booking_id = ${b.id} order by created_at desc` as unknown as Promise<{ id: number; kind: string; status: string; created_at: string }[]>,
    sql`select subject, status, created_at from admin_messages where (object_type = 'gig_booking' and object_id = ${String(b.id)}) or (object_type = 'gig_case' and object_id in (select id::text from gig_cases where booking_id = ${b.id})) order by created_at desc limit 20`.catch(() => []) as unknown as Promise<{ subject: string; status: string; created_at: string }[]>,
  ]);
  const snap = b.service_snapshot as { title?: string; package?: string; deliverables?: string; price_minor?: number; policy?: string; policy_version?: number; note?: string };
  const tz = b.timezone || "UTC";
  const H = () => <><input type="hidden" name="booking" value={b.id} /><input type="hidden" name="version" value={b.version} /><input type="hidden" name="return" value={here} /></>;
  const payable = b.total_minor - b.platform_fee_minor - (b.processing_minor ?? 0) - b.refunded_minor;
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label="Booking details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 56, height: 56, borderRadius: 12 }}><Icon name="calendar-check" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Booking #{b.id}{b.wp_id ? ` · WordPress order ${b.wp_id}` : ""}</div>
          <h2>{b.gig_title ?? snap.title ?? "Gig booking"}</h2>
          <div className="muted small">{b.remote ? "Remote" : b.location || "In person"} · {b.service_at ? zonedLabel(b.service_at, tz) : "No service date"}{b.timezone ? ` (${b.timezone})` : ""}</div>
          <div className="states"><Pill v={BOOKING[b.status]} /><Pill v={PAYMENT[b.payment_state]} />{b.refund_state && <Pill v={REFUND[b.refund_state]} />}{b.open_cases > 0 && <span className="pill bad">{b.open_cases} open case</span>}</div>
        </div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Back to list" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <nav className="tabs" aria-label="Booking sections">
        {[["overview", "Overview"], ["payment", "Payment"], ["messages", "Messages"], ["activity", "Activity"]].map(([k, t]) => <a key={k} href={link(BASE, sp, { btab: k === "overview" ? undefined : k })} aria-current={btab === k ? "page" : undefined}>{t}</a>)}
      </nav>
      {btab === "overview" && (
        <>
          <dl className="kv">
            <dt>Buyer</dt><dd>{b.buyer ?? b.buyer_name ?? "—"}{b.buyer_email ? <span className="sub">{pii ? b.buyer_email : maskEmail(b.buyer_email)}</span> : null}</dd>
            <dt>Provider</dt><dd><a href={link(BASE, {}, { tab: "providers", open: String(b.provider_id) })}>{b.provider_name ?? "Provider"}</a></dd>
            <dt>Gig</dt><dd>{b.gig_id ? <a href={link(BASE, {}, { tab: "gigs", open: String(b.gig_id) })}>#{b.gig_id} {b.gig_title}</a> : "No longer linked"}</dd>
            <dt>Purchased</dt><dd>{snap.package || "Standard"}{snap.price_minor ? ` · ${money(snap.price_minor, b.currency)}` : ""}{snap.deliverables ? <span className="sub">{snap.deliverables}</span> : null}<span className="sub">As bought; later gig edits don&apos;t change it.</span></dd>
            <dt>Service</dt><dd>{b.service_at ? zonedLabel(b.service_at, tz) : "Not scheduled"}{b.duration_min ? ` · ${b.duration_min} min` : ""}<span className="sub">{b.remote ? MODE.online : `In person · ${b.location || "location not given"}`}</span></dd>
            {b.requirements && <><dt>Requirements</dt><dd style={{ whiteSpace: "pre-wrap" }}>{b.requirements}</dd></>}
            <dt>Venue / contact</dt><dd>{b.venue_private ? (can(staff, "bookings.manage") && pii ? b.venue_private : "Restricted: visible to staff with contact-details access") : "—"}</dd>
            <dt>Cancellation policy</dt><dd>{snap.policy ? <>{snap.policy}<span className="sub">Version {snap.policy_version ?? 1}, as purchased</span></> : "None recorded with the booking"}</dd>
            <dt>Support</dt><dd>{b.assignee ?? "Unassigned"}{b.support_ref ? <> · <a href={`/manage/support/?open=${encodeURIComponent(b.support_ref)}`}>case {b.support_ref}</a></> : ""}</dd>
          </dl>
          <h3>What has happened</h3>
          <ol className="timeline small">
            <li><b>Booked</b> · {when(b.created_at)}</li>
            {events.map((e, i) => <li key={i}><b>{e.kind}</b> · {when(e.created_at)}{e.name ? ` · ${e.name}` : ""}{e.note ? <span className="sub">{e.note}</span> : null}</li>)}
          </ol>
          <p className="small muted">Only things that actually happened are listed; upcoming steps aren&apos;t shown as done.</p>
          {can(staff, "bookings.manage") && (
            <>
              {NEXT[b.status]!.length > 0 && (
                <form action={updateBooking}><H /><input type="hidden" name="op" value="status" />
                  <div className="grid g2" style={{ gap: 10 }}>
                    <div className="field"><label htmlFor="bs">Move booking to</label><select id="bs" name="status">{NEXT[b.status]!.map((s) => <option key={s} value={s}>{BOOKING[s]![0]}</option>)}</select></div>
                    <div className="field"><label htmlFor="br">Reason <span className="muted">(needed to decline, cancel or expire)</span></label><input id="br" name="reason" maxLength={1000} /></div>
                  </div>
                  <button className="btn-a sm">Update status</button> <span className="small muted">Payment, refunds and payouts don&apos;t change with this.</span>
                </form>
              )}
              <details className="more"><summary>Reschedule</summary>
                <form action={updateBooking}><H /><input type="hidden" name="op" value="reschedule" />
                  <div className="grid g2" style={{ gap: 10 }}>
                    <div className="field"><label htmlFor="bsl">New date and time</label><input id="bsl" type="datetime-local" name="service_local" defaultValue={utcToZonedInput(b.service_at, tz)} required /></div>
                    <div className="field"><label htmlFor="bz">Time zone</label><select id="bz" name="timezone" defaultValue={(ZONES as readonly string[]).includes(tz) ? tz : "UTC"}>{ZONES.map((z) => <option key={z} value={z}>{z}</option>)}</select></div>
                  </div>
                  <div className="field"><label htmlFor="bsr">Reason</label><input id="bsr" name="reason" required minLength={3} maxLength={1000} /></div>
                  <button className="btn-a ghost sm">Reschedule</button></form></details>
              <details className="more"><summary>Assign support owner</summary>
                <form action={updateBooking}><H /><input type="hidden" name="op" value="assign" />
                  <div className="grid g2" style={{ gap: 10 }}>
                    <div className="field"><label htmlFor="ba">Staff email or username</label><input id="ba" name="assignee" maxLength={120} /></div>
                    <div className="field"><label htmlFor="bsc">Support case number</label><input id="bsc" name="support_ref" maxLength={60} defaultValue={b.support_ref} /></div>
                  </div>
                  <button className="btn-a ghost sm">Save</button></form></details>
              <details className="more"><summary>Open a cancellation or dispute case</summary>
                <form action={openCase}><input type="hidden" name="booking" value={b.id} /><input type="hidden" name="return" value={here} />
                  <div className="grid g2" style={{ gap: 10 }}>
                    <div className="field"><label htmlFor="ck">Case</label><select id="ck" name="kind"><option value="cancellation">Cancellation request</option><option value="dispute">Dispute</option></select></div>
                    <div className="field"><label htmlFor="cb">Raised by</label><select id="cb" name="raised_by"><option value="buyer">Buyer</option><option value="provider">Provider</option><option value="staff">Staff</option><option value="processor">Payment processor (chargeback)</option></select></div>
                    <div className="field"><label htmlFor="cp">Stripe dispute id <span className="muted">(chargebacks)</span></label><input id="cp" name="processor_ref" maxLength={80} placeholder="dp_…" /></div>
                    <div className="field"><label htmlFor="cr">Respond by <span className="muted">(optional; default 2 business days)</span></label><input id="cr" type="datetime-local" name="respond_local" /><input type="hidden" name="timezone" value="UTC" /></div>
                  </div>
                  <div className="field"><label htmlFor="cx">What happened</label><textarea id="cx" name="reason" required minLength={5} maxLength={2000} style={{ minHeight: 60 }} /></div>
                  <div className="field"><label htmlFor="ce">Evidence <span className="muted">(optional)</span></label><textarea id="ce" name="evidence" maxLength={4000} style={{ minHeight: 50 }} /></div>
                  <button className="btn-a ghost sm">Open case</button></form></details>
            </>
          )}
          {cases.length > 0 && <><h3>Cases</h3><ul className="list">{cases.map((c) => <li key={c.id}><span className="grow"><a href={link(BASE, {}, { tab: c.kind === "dispute" ? "disputes" : "cancellations", open: String(c.id) })}><b>{c.kind === "dispute" ? "Dispute" : "Cancellation"} #{c.id}</b></a><span>{day(c.created_at)}</span></span><span className="pill">{c.status.replace(/_/g, " ")}</span></li>)}</ul></>}
        </>
      )}
      {btab === "payment" && (!fin ? <p className="muted small">The payment breakdown needs the View Booking Finances permission.</p> : (
        <>
          <table className="tbl small" style={{ marginTop: 8 }}><tbody>
            <tr><td>Booking subtotal</td><td className="num">{money(b.subtotal_minor, b.currency)}</td></tr>
            {b.discount_minor > 0 && <tr><td>Discounts</td><td className="num">−{money(b.discount_minor, b.currency)}</td></tr>}
            <tr><td>Taxes</td><td className="num">{b.tax_minor ? money(b.tax_minor, b.currency) : "None recorded"}</td></tr>
            {b.buyer_fee_minor > 0 && <tr><td>Buyer fee</td><td className="num">{money(b.buyer_fee_minor, b.currency)}</td></tr>}
            <tr><td><b>Total charged</b></td><td className="num"><b>{money(b.total_minor, b.currency)}</b></td></tr>
            <tr><td>Platform commission{typeof b.fee_snapshot.rate === "number" ? ` (${Math.round(Number(b.fee_snapshot.rate) * 1000) / 10}% under this booking's rule)` : ""}</td><td className="num">{money(b.platform_fee_minor, b.currency)}</td></tr>
            <tr><td>Provider processing charges</td><td className="num">{b.processing_minor === null ? "Not reported" : money(b.processing_minor, b.currency)}</td></tr>
            <tr><td>Refunds</td><td className="num">{b.refunded_minor ? `−${money(b.refunded_minor, b.currency)}` : "None"}</td></tr>
            <tr><td><b>Provider payable</b></td><td className="num"><b>{money(Math.max(0, payable), b.currency)}</b>{b.processing_minor === null ? <span className="sub">before processing charges</span> : null}</td></tr>
          </tbody></table>
          <dl className="kv">
            <dt>Customer payment</dt><dd>{PAYMENT[b.payment_state]?.[0]} · {b.gateway === "none" ? "no gateway" : b.gateway === "stripe" ? "Stripe" : "Paystack"}{b.provider_ref ? <span className="sub">{b.provider_ref}{b.payment_intent ? ` · ${b.payment_intent}` : ""}</span> : null}</dd>
            <dt>Transfer to provider</dt><dd>{b.transfer_state === "not_applicable" ? (b.gateway === "stripe" ? "Not needed: charged directly on the provider's Stripe account" : "Not applicable") : b.transfer_state}</dd>
            <dt>Provider bank payout</dt><dd>{b.payout_state === "not_applicable" ? "Handled by Stripe on the provider's own account" : b.payout_state === "unknown" ? (b.gateway === "paystack" ? "Made by WordPress through Paystack; status not reported here yet" : "Not reported") : b.payout_state}{b.payout_ref ? ` · ${b.payout_ref}` : ""}</dd>
            <dt>Dispute / chargeback</dt><dd>{cases.some((c) => c.kind === "dispute" && ["open", "info_requested", "escalated"].includes(c.status)) ? "Open dispute (see Cases)" : "None open"}</dd>
          </dl>
          <p className="small muted">There are no payout controls here: this app isn&apos;t connected to Stripe or Paystack yet, and funds are never held in escrow by Tokunbo.</p>
          <h3>Refunds</h3>
          {refunds.length === 0 ? <p className="muted small">No refunds.</p> : <ul className="list">{refunds.map((r) => (
            <li key={r.id} style={{ flexWrap: "wrap" }}><span className="grow"><b>{money(r.amount_minor, r.currency)}</b><span>{r.reason} · requested by {r.requester ?? "staff"} {day(r.created_at)}{r.provider_ref ? ` · ${r.provider_ref}` : ""}{r.failure ? ` · ${r.failure}` : ""}</span></span><Pill v={REFUND[r.status]} />
              {can(staff, "finance.refund") && r.status === "requested" && <form action={decideRefund} style={{ display: "inline-flex", gap: 6 }}><input type="hidden" name="refund" value={r.id} /><input type="hidden" name="return" value={here} /><button className="btn-a sm" name="op" value="approve" disabled={r.requested_by === staff.id} title={r.requested_by === staff.id ? "A different person must approve" : undefined}>Approve</button><button className="btn-a ghost sm" name="op" value="reject">Reject</button></form>}
              {can(staff, "finance.refund") && r.status === "approved" && <form action={decideRefund} style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}><input type="hidden" name="refund" value={r.id} /><input type="hidden" name="return" value={here} /><input name="ref" placeholder="Refund id (re_…)" aria-label="Refund id" /><button className="btn-a sm" name="op" value="record">Record refund</button><input name="failure" placeholder="Error, if it failed" aria-label="Failure" /><button className="btn-a ghost sm" name="op" value="failed">Mark failed</button></form>}
            </li>))}</ul>}
          {can(staff, "bookings.disputes") && ["paid", "partially_refunded"].includes(b.payment_state) && !refunds.some((r) => ["requested", "approved"].includes(r.status)) && (
            <details className="more"><summary>Request a refund</summary>
              <form action={requestRefund}><input type="hidden" name="booking" value={b.id} /><input type="hidden" name="return" value={here} />
                <div className="grid g2" style={{ gap: 10 }}>
                  <div className="field"><label htmlFor="ra">Amount ({b.currency.toUpperCase()})</label><input id="ra" name="amount" inputMode="decimal" required defaultValue={((b.total_minor - b.refunded_minor) / 100).toFixed(2)} /></div>
                  <div className="field"><label htmlFor="rc">Case number <span className="muted">(optional)</span></label><input id="rc" name="case" inputMode="numeric" defaultValue={cases[0]?.id ?? ""} /></div>
                </div>
                <div className="field"><label htmlFor="rr">Reason and policy</label><input id="rr" name="reason" required minLength={5} maxLength={1000} /></div>
                <button className="btn-a ghost sm">Request refund</button></form></details>
          )}
        </>
      ))}
      {btab === "messages" && (
        <>
          <p className="small muted">Buyer and provider conversations aren&apos;t browsable here. This shows messages staff sent about this booking or its cases. Open a dispute case to attach relevant message excerpts as evidence.</p>
          {msgs.length === 0 ? <p className="muted small">No messages sent about this booking.</p> : <ul className="list">{msgs.map((m, i) => <li key={i}><span className="grow"><b>{m.subject}</b><span>{when(m.created_at)}</span></span><span className="pill">{m.status}</span></li>)}</ul>}
        </>
      )}
      {btab === "activity" && (
        <>
          <form action={gigNote}><input type="hidden" name="type" value="gig_booking" /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="return" value={here} />
            <div className="field"><label htmlFor="bn">Internal note <span className="muted">(staff only)</span></label><textarea id="bn" name="body" required minLength={2} maxLength={4000} style={{ minHeight: 60 }} /></div>
            <button className="btn-a ghost sm">Add note</button></form>
          <RecordTimeline type="gig_booking" id={String(b.id)} />
        </>
      )}
    </aside>
  );
}
