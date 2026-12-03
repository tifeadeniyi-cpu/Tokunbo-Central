import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, money, maskEmail, dueLabel, initials } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { ZONES } from "@/lib/admin/tz";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, SLOT_LABEL, STAGE_LABEL } from "@/lib/admin/artists";
import { savePlacement, updatePlacement, saveInquiry, updateInquiry } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Due = ({ d }: { d: string | null }) => { const x = dueLabel(d); return <span className={`pill ${x.tone}`}>{x.text}</span>; };
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const OPEN_STAGES = ["new", "assigned", "awaiting_response", "discussing"];

type Placement = { id: number; artist_id: number; artist: string; slot: string; basis: string; order_ref: string; starts_at: string; ends_at: string; timezone: string; exclusive: boolean; status: string; assets_approved: boolean; deliverables: string; delivery: string; proof_url: string; fallback: string };

/** Live state is derived from approved status + dates, never from payment. Paid placements carry their order reference. */
const state = (p: Placement): [string, string] => {
  const now = Date.now();
  if (p.status === "cancelled") return ["Cancelled", "muted"];
  if (p.status === "planned") return [p.assets_approved ? "Assets approved · awaiting approval" : "Planned · assets pending", "warn"];
  if (new Date(p.ends_at).getTime() < now) return [p.delivery === "delivered" ? "Ended · delivered" : "Ended · delivery not recorded", p.delivery === "delivered" ? "muted" : "warn"];
  if (new Date(p.starts_at).getTime() > now) return ["Approved · scheduled", ""];
  return ["Live now", "ok"];
};

export async function Spotlights({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const view = ["current", "upcoming", "past", "all"].includes(sp.view ?? "") ? sp.view! : "current";
  const slot = Object.keys(SLOT_LABEL).includes(sp.slot ?? "") ? sp.slot! : "";
  const artist = /^\d{1,12}$/.test(sp.artist ?? "") ? sp.artist! : "";
  const rows = (await sql`select l.*, p.name artist from artist_placements l join artist_profiles p on p.id = l.artist_id
    where (${slot} = '' or l.slot = ${slot}) and (${artist} = '' or l.artist_id::text = ${artist})
      and (${view} = 'all' or (${view} = 'current' and l.status <> 'cancelled' and l.ends_at > now() and l.starts_at <= now() + interval '14 days')
        or (${view} = 'upcoming' and l.status <> 'cancelled' and l.starts_at > now()) or (${view} = 'past' and (l.ends_at <= now() or l.status = 'cancelled')))
    order by ${view === "past" ? sql`l.ends_at desc` : sql`l.starts_at`} limit ${PER + 1} offset ${(page - 1) * PER}`) as Placement[];
  const shown = rows.slice(0, PER);
  const manage = can(staff, "placements.manage");
  const here = link(BASE, sp);
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="spotlights" />
        <select name="view" defaultValue={view} aria-label="When"><option value="current">Live now and next 14 days</option><option value="upcoming">All upcoming</option><option value="past">Past and cancelled</option><option value="all">All</option></select>
        <select name="slot" defaultValue={slot} aria-label="Placement"><option value="">Any placement</option>{Object.entries(SLOT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {artist && <input type="hidden" name="artist" value={artist} />}
        <button className="btn-a ghost">Apply</button>
        {(artist || slot || view !== "current") && <a className="btn-a ghost" href={link(BASE, {}, { tab: "spotlights" })}>Clear</a>}
      </form>
      {manage && (
        <details className="more" style={{ margin: "4px 0 10px" }} open={Boolean(artist) && shown.length === 0}><summary>Plan a placement</summary>
          <form action={savePlacement}><input type="hidden" name="return" value={here} />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="pl-a">Artist ID</label><input id="pl-a" name="artist" inputMode="numeric" required defaultValue={artist} /></div>
              <div className="field"><label htmlFor="pl-s">Placement</label><select id="pl-s" name="slot" required>{Object.entries(SLOT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="field"><label htmlFor="pl-b">Basis</label><select id="pl-b" name="basis" required><option value="editorial">Editorial (our pick)</option><option value="paid">Paid promotion</option></select></div>
              <div className="field"><label htmlFor="pl-o">Order reference <span className="muted">(required if paid)</span></label><input id="pl-o" name="order_ref" maxLength={120} /></div>
              <div className="field"><label htmlFor="pl-st">Starts</label><input id="pl-st" type="datetime-local" name="starts_local" required /></div>
              <div className="field"><label htmlFor="pl-en">Ends</label><input id="pl-en" type="datetime-local" name="ends_local" required /></div>
              <div className="field"><label htmlFor="pl-z">Time zone</label><select id="pl-z" name="timezone" defaultValue="America/Chicago">{ZONES.map((z) => <option key={z} value={z}>{z}</option>)}</select></div>
              <div className="field"><label htmlFor="pl-f">Fallback if assets are late</label><input id="pl-f" name="fallback" maxLength={500} /></div>
            </div>
            <div className="field"><label htmlFor="pl-d">Deliverables</label><textarea id="pl-d" name="deliverables" maxLength={1000} style={{ minHeight: 50 }} placeholder="For example: portrait, 60-word blurb, one Spotify link" /></div>
            <label className="check"><input type="checkbox" name="exclusive" /> Exclusive: no other exclusive placement in this slot at the same time</label>
            <button className="btn-a sm">Plan placement</button>
          </form>
        </details>
      )}
      {shown.length === 0 ? <div className="empty"><b>No placements here.</b>A spotlight is live only while an approved placement&apos;s dates include today.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Artist</th><th>Placement</th><th>Dates</th><th>State</th>{manage && <th><span className="sr-only">Actions</span></th>}</tr></thead>
          <tbody>{shown.map((p) => (
            <tr key={p.id}>
              <td><a className="ttl" href={link(BASE, {}, { open: String(p.artist_id) })}>{p.artist}</a><span className="sub">#{p.id} · {p.basis === "paid" ? `Paid · ${p.order_ref}` : "Editorial"}{p.exclusive ? " · exclusive" : ""}</span></td>
              <td>{SLOT_LABEL[p.slot]}{p.deliverables ? <span className="sub" title={p.deliverables}>{p.deliverables}</span> : null}</td>
              <td className="nowrap">{day(p.starts_at)} – {day(p.ends_at)}<span className="sub">{p.timezone}</span></td>
              <td><Pill v={state(p)} />{p.proof_url ? <span className="sub"><a href={p.proof_url} target="_blank" rel="noopener nofollow">Proof</a></span> : null}</td>
              {manage && <td className="nowrap">
                {p.status === "planned" && !p.assets_approved && <form action={updatePlacement} style={{ display: "inline" }}><input type="hidden" name="placement" value={p.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="assets" /><button className="btn-a ghost sm">Assets OK</button></form>}
                {p.status === "planned" && p.assets_approved && <form action={updatePlacement} style={{ display: "inline" }}><input type="hidden" name="placement" value={p.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="approve" /><button className="btn-a sm">Approve</button></form>}
                {p.status !== "cancelled" && (
                  <details className="menu" style={{ display: "inline-block" }}><summary className="btn-a ghost sm" aria-label="More actions">⋯</summary><div>
                    {p.status === "approved" && p.delivery !== "delivered" && new Date(p.starts_at) <= new Date() && <form action={updatePlacement}><input type="hidden" name="placement" value={p.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="delivered" /><input name="proof_url" placeholder="Link proving it ran" aria-label="Proof link" required /> <button className="btn-a ghost sm">Record delivery</button></form>}
                    <form action={updatePlacement}><input type="hidden" name="placement" value={p.id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="cancel" /><input name="reason" placeholder="Reason" aria-label="Cancel reason" required minLength={3} /> <button className="btn-a ghost sm">Cancel placement</button></form>
                  </div></details>
                )}
              </td>}
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
      <p className="small muted">Paid placements are promotions, not editorial endorsements, and are labelled that way on the site. Payment never makes a spotlight live by itself: it needs approved assets and dates.</p>
    </>
  );
}

type Inquiry = { id: number; artist_id: number; artist: string; requester_name: string; requester_email: string; event_type: string; requested_at: string | null; timezone: string; location: string; budget_minor: number | null; currency: string; message: string; consent_share: boolean; stage: string; assignee: string | null; respond_by: string | null; booking_ref: string; version: number; created_at: string };

export async function Inquiries({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "inquiries.view")) return <div className="empty"><b>Booking inquiries need the View Booking Inquiries permission.</b>Ask an owner to grant it under Settings → Team &amp; roles.</div>;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const stage = sp.stage === "all" || Object.keys(STAGE_LABEL).includes(sp.stage ?? "") ? sp.stage! : "open";
  const rows = (await sql`select i.*, p.name artist, a.name assignee from artist_inquiries i join artist_profiles p on p.id = i.artist_id left join "user" a on a.id = i.assignee_id
    where (${stage} = 'all' or (${stage} = 'open' and i.stage = any(${OPEN_STAGES})) or i.stage = ${stage})
      and (${q} = '' or p.name ilike ${like} or i.requester_name ilike ${like} or i.event_type ilike ${like} or i.id::text = ${q})
    order by (i.stage = any(${OPEN_STAGES}) and i.respond_by < now()) desc, i.respond_by nulls last, i.created_at desc limit ${PER + 1} offset ${(page - 1) * PER}`) as Inquiry[];
  const shown = rows.slice(0, PER);
  const here = link(BASE, sp);
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="inquiries" />
        <input type="search" name="q" defaultValue={q} placeholder="Artist, requester, event or ID" aria-label="Search inquiries" />
        <select name="stage" defaultValue={stage} aria-label="Stage"><option value="open">Open</option><option value="all">All stages</option>{Object.entries(STAGE_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {(q || stage !== "open") && <a className="btn-a ghost" href={link(BASE, {}, { tab: "inquiries" })}>Clear</a>}
      </form>
      <details className="more" style={{ margin: "4px 0 10px" }}><summary>Record an inquiry received by email or phone</summary>
        <form action={saveInquiry}><input type="hidden" name="return" value={here} />
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="iq-a">Artist ID</label><input id="iq-a" name="artist" inputMode="numeric" required /></div>
            <div className="field"><label htmlFor="iq-t">Event type</label><input id="iq-t" name="event_type" maxLength={120} placeholder="Wedding, festival, corporate…" /></div>
            <div className="field"><label htmlFor="iq-n">Requester name</label><input id="iq-n" name="requester_name" required minLength={2} maxLength={120} /></div>
            <div className="field"><label htmlFor="iq-e">Requester email</label><input id="iq-e" type="email" name="requester_email" maxLength={200} /></div>
            <div className="field"><label htmlFor="iq-d">Requested date and time</label><input id="iq-d" type="datetime-local" name="requested_local" /></div>
            <div className="field"><label htmlFor="iq-z">Time zone</label><select id="iq-z" name="timezone" defaultValue="America/Chicago">{ZONES.map((z) => <option key={z} value={z}>{z}</option>)}</select></div>
            <div className="field"><label htmlFor="iq-l">Location</label><input id="iq-l" name="location" maxLength={200} /></div>
            <div className="field"><label htmlFor="iq-b">Budget <span className="muted">(optional)</span></label><div style={{ display: "flex", gap: 6 }}><input id="iq-b" name="budget" inputMode="decimal" style={{ flex: 1 }} /><input name="currency" defaultValue="USD" maxLength={3} aria-label="Currency" style={{ width: 70 }} /></div></div>
          </div>
          <div className="field"><label htmlFor="iq-m">Message</label><textarea id="iq-m" name="message" maxLength={4000} style={{ minHeight: 60 }} /></div>
          <label className="check"><input type="checkbox" name="consent" /> The requester agreed their details can be shared with the artist&apos;s representative</label>
          <button className="btn-a sm">Record inquiry</button>
        </form>
      </details>
      {shown.length === 0 ? <div className="empty"><b>{stage === "open" && !q ? "No open booking inquiries." : "No inquiries match these filters."}</b>Inquiries are requests. Confirmed bookings live in Gigs &amp; Bookings.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Inquiry</th><th>Requested for</th><th>Respond by</th><th>Stage</th></tr></thead>
          <tbody>{shown.map((i) => (
            <tr key={i.id} className={sp.open === String(i.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(i.id) })}>{i.artist}</a><span className="sub">#{i.id} · {i.event_type || "Event"} · from {i.requester_name}</span></td>
              <td className="nowrap">{i.requested_at ? day(i.requested_at) : <span className="muted">No date</span>}<span className="sub">{i.location || "—"}</span></td>
              <td className="nowrap">{OPEN_STAGES.includes(i.stage) ? <Due d={i.respond_by} /> : "—"}</td>
              <td><Pill v={STAGE_LABEL[i.stage]} />{i.assignee ? <span className="sub"><span className="avatar sm" aria-hidden="true">{initials(i.assignee)}</span> {i.assignee}</span> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

export async function InquiryPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  if (!can(staff, "inquiries.view")) return null;
  const [i] = (await sql`select i.*, p.name artist, a.name assignee from artist_inquiries i join artist_profiles p on p.id = i.artist_id left join "user" a on a.id = i.assignee_id where i.id = ${id}`) as Inquiry[];
  if (!i) return <aside className="panel drawer"><div className="empty"><b>Inquiry not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const pii = can(staff, "members.pii");
  return (
    <aside className="panel drawer" aria-label="Inquiry details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 56, height: 56, borderRadius: 12 }}><Icon name="mail" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Booking inquiry #{i.id} · received {when(i.created_at)}</div>
          <h2>{i.artist}</h2>
          <div className="muted small">{i.event_type || "Event"}{i.requested_at ? ` · ${when(i.requested_at)}` : ""}{i.location ? ` · ${i.location}` : ""}</div>
          <div className="states"><Pill v={STAGE_LABEL[i.stage]} />{OPEN_STAGES.includes(i.stage) && <Due d={i.respond_by} />}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="banner info small"><Icon name="alert" size={16} /> <span>An inquiry is a request, not a booking. Nothing is confirmed or charged here.</span></div>
      <dl className="kv">
        <dt>Artist</dt><dd><a href={link(BASE, {}, { open: String(i.artist_id) })}>Profile #{i.artist_id}</a></dd>
        <dt>Requester</dt><dd>{i.requester_name}{i.requester_email ? <span className="sub">{pii ? i.requester_email : maskEmail(i.requester_email)}</span> : null}</dd>
        <dt>Requested for</dt><dd>{i.requested_at ? `${when(i.requested_at)}${i.timezone ? ` (${i.timezone})` : ""}` : "No date given"}</dd>
        <dt>Budget</dt><dd>{i.budget_minor !== null ? money(i.budget_minor, i.currency) : "Not given"}</dd>
        <dt>Message</dt><dd style={{ whiteSpace: "pre-wrap" }}>{i.message || "—"}</dd>
        <dt>Sharing</dt><dd>{i.consent_share ? "Agreed to share details with the representative" : "Not agreed: don't pass contact details on"}</dd>
        <dt>Assigned to</dt><dd>{i.assignee ?? "Nobody"}</dd>
        {i.booking_ref && <><dt>Booking</dt><dd>{i.booking_ref}</dd></>}
      </dl>
      <form action={updateInquiry}><input type="hidden" name="inquiry" value={i.id} /><input type="hidden" name="version" value={i.version} /><input type="hidden" name="return" value={here} />
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="iu-s">Stage</label><select id="iu-s" name="stage" defaultValue={i.stage}>{Object.entries(STAGE_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="iu-a">Assign to <span className="muted">(email or username)</span></label><input id="iu-a" name="assignee" maxLength={120} /></div>
        </div>
        <div className="field"><label htmlFor="iu-b">Booking reference <span className="muted">(if a booking was created in Gigs &amp; Bookings)</span></label><input id="iu-b" name="booking_ref" maxLength={120} defaultValue={i.booking_ref} /></div>
        <button className="btn-a sm">Save</button>
      </form>
      <h3>History</h3>
      <RecordTimeline type="artist" id={String(i.artist_id)} />
    </aside>
  );
}
