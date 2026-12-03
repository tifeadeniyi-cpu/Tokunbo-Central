import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, plain, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { ZONES, utcToZonedInput, zonedLabel } from "@/lib/admin/tz";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, EVENT_COLS, EVENT_FROM, PUBLICATION, PUB_LABEL, LIFECYCLE_LABEL, MODE_LABEL, SALES_LABEL, FEE_LABEL, type Ev } from "@/lib/admin/events";
import { saveEvent, setPublication, changeLifecycle, setListingFee, saveTicketType, issueTickets, eventNote, checkTicketLinks } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const SORTS: Record<string, string> = { soon: "Starting soonest", recent: "Recently updated", title: "Title A–Z" };
const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "’").replace(/&#8211;/g, "–");
type Row = Ev & { sold: number; rsvps: number; comps: number };

/** When (venue local) for list rows: the venue clock time WordPress showed, or the start converted to the event's zone. */
const whenLocal = (e: Ev) => (e.start_local ? e.start_local : e.starts_at ? zonedLabel(e.starts_at, e.timezone || "UTC") : "No date");

export async function EventsList({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = {
    pub: (PUBLICATION as readonly string[]).includes(sp.pub ?? "") ? sp.pub! : "", country: (sp.country ?? "").slice(0, 80), cat: (sp.cat ?? "").slice(0, 80),
    mode: MODE_LABEL[sp.mode ?? ""] ? sp.mode! : "", source: ["wordpress", "import", "admin", "submission"].includes(sp.source ?? "") ? sp.source! : "",
    when: ["upcoming", "past", "all"].includes(sp.when ?? "") ? sp.when! : "upcoming", life: LIFECYCLE_LABEL[sp.life ?? ""] ? sp.life! : "",
    from: /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : "", to: /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : "", link: sp.link === "broken",
  };
  const sort = SORTS[sp.sort ?? ""] ? sp.sort! : f.when === "past" ? "recent" : "soon";
  const view = sp.view === "calendar" ? "calendar" : "list";
  const where = sql`(${q} = '' or e.title ilike ${like} or coalesce(o.name, '') ilike ${like} or coalesce(v.city, '') ilike ${like} or e.wp_id::text = ${q})
      and (${f.pub} = '' or coalesce(a.publication, case when e.status = 'publish' then 'published' else 'in_review' end) = ${f.pub})
      and (${f.country} = '' or v.country = ${f.country}) and (${f.cat} = '' or a.category = ${f.cat})
      and (${f.mode} = '' or coalesce(a.ticketing_mode, case when e.website <> '' then 'external' else 'none' end) = ${f.mode})
      and (${f.source} = '' or coalesce(a.source, 'wordpress') = ${f.source}) and (${f.life} = '' or coalesce(a.lifecycle, 'scheduled') = ${f.life})
      and (${f.when} = 'all' or (${f.when} = 'upcoming' and e.starts_at >= now()) or (${f.when} = 'past' and e.starts_at < now()))
      and (${f.from} = '' or e.starts_at >= ${f.from || null}::date) and (${f.to} = '' or e.starts_at < ${f.to || null}::date + 1)
      and (not ${f.link} or a.link_status = 'broken')`;
  const [countries, cats] = await Promise.all([
    sql`select v.country, count(*)::int n from events e join venues v on v.wp_id = e.venue_wp_id where v.country <> '' group by 1 order by n desc limit 60` as unknown as Promise<{ country: string; n: number }[]>,
    sql`select category, count(*)::int n from event_admin where category <> '' group by 1 order by n desc limit 60` as unknown as Promise<{ category: string; n: number }[]>,
  ]);
  const filtered = q || f.pub || f.country || f.cat || f.mode || f.source || f.life || f.from || f.to || f.link || f.when !== "upcoming";

  const filters = (
    <form className="filters" method="get">
      <input type="hidden" name="view" value={view} />
      <input type="search" name="q" defaultValue={q} placeholder="Event, organizer, city or ID" aria-label="Search events" />
      <select name="when" defaultValue={f.when} aria-label="Upcoming or past"><option value="upcoming">Upcoming</option><option value="past">Past</option><option value="all">All dates</option></select>
      <select name="pub" defaultValue={f.pub} aria-label="Publication status"><option value="">Any publication</option>{PUBLICATION.map((p) => <option key={p} value={p}>{PUB_LABEL[p]![0]}</option>)}</select>
      <select name="mode" defaultValue={f.mode} aria-label="Ticketing mode"><option value="">Any ticketing</option>{Object.entries(MODE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <select name="country" defaultValue={f.country} aria-label="Country"><option value="">Any country</option>{countries.map((c) => <option key={c.country} value={c.country}>{c.country} ({c.n})</option>)}</select>
      <select name="cat" defaultValue={f.cat} aria-label="Category"><option value="">Any category</option>{cats.map((c) => <option key={c.category} value={c.category}>{c.category} ({c.n})</option>)}</select>
      <select name="source" defaultValue={f.source} aria-label="Source"><option value="">Any source</option><option value="wordpress">WordPress</option><option value="import">Imported</option><option value="admin">Created here</option><option value="submission">Organizer submission</option></select>
      <select name="life" defaultValue={f.life} aria-label="Schedule status"><option value="">Any schedule status</option>{Object.entries(LIFECYCLE_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
      <input type="date" name="from" defaultValue={f.from} aria-label="Starting from" />
      <input type="date" name="to" defaultValue={f.to} aria-label="Starting until" />
      <select name="sort" defaultValue={sort} aria-label="Sort">{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <button className="btn-a ghost">Apply</button>
      {filtered && <a className="btn-a ghost" href={link(BASE, { view: view === "calendar" ? "calendar" : undefined })}>Clear</a>}
    </form>
  );
  const viewSwitch = (
    <nav className="seg" aria-label="View" style={{ marginBottom: 10 }}>
      <a href={link(BASE, sp, { view: undefined, page: undefined })} aria-current={view === "list" ? "page" : undefined}><Icon name="list" size={16} /> List</a>
      <a href={link(BASE, sp, { view: "calendar", page: undefined })} aria-current={view === "calendar" ? "page" : undefined}><Icon name="calendar" size={16} /> Calendar</a>
    </nav>
  );

  if (view === "calendar") {
    const m = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : new Date().toISOString().slice(0, 7);
    const first = new Date(`${m}-01T00:00:00Z`);
    const next = new Date(first); next.setUTCMonth(next.getUTCMonth() + 1);
    const prev = new Date(first); prev.setUTCMonth(prev.getUTCMonth() - 1);
    const rows = (await sql`select e.wp_id, e.title, (e.starts_at at time zone coalesce(nullif(e.timezone, ''), 'UTC'))::date d, coalesce(a.lifecycle, 'scheduled') lifecycle,
        coalesce(a.publication, 'published') publication from ${EVENT_FROM}
      where ${where} and (e.starts_at at time zone coalesce(nullif(e.timezone, ''), 'UTC'))::date >= ${m + "-01"}::date and (e.starts_at at time zone coalesce(nullif(e.timezone, ''), 'UTC'))::date < ${next.toISOString().slice(0, 10)}::date
      order by e.starts_at limit 600`) as { wp_id: number; title: string; d: unknown; lifecycle: string; publication: string }[];
    const byDay = new Map<string, typeof rows>();
    for (const r of rows) { const k = (r.d instanceof Date ? r.d.toISOString() : String(r.d)).slice(0, 10); byDay.set(k, [...(byDay.get(k) ?? []), r]); }
    const lead = (first.getUTCDay() + 6) % 7;
    const days = new Date(next.getTime() - 86400000).getUTCDate();
    const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`)];
    return (
      <>
        {filters}
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>{viewSwitch}
          <a className="btn-a ghost sm" href={link(BASE, sp, { month: prev.toISOString().slice(0, 7) })}>← {prev.toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</a>
          <b>{first.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</b>
          <a className="btn-a ghost sm" href={link(BASE, sp, { month: next.toISOString().slice(0, 7) })}>{next.toLocaleString("en-US", { month: "short", timeZone: "UTC" })} →</a>
          <span className="small muted">Days are in each event&apos;s own time zone · {rows.length} events</span>
        </div>
        <div className="tbl-wrap"><div className="cal" role="grid" aria-label="Event calendar">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="dow" role="columnheader">{d}</div>)}
          {cells.map((c, i) => (
            <div key={i} className={`day${c ? "" : " out"}${c === new Date().toISOString().slice(0, 10) ? " today" : ""}`} role="gridcell">
              {c && <><span className="n">{Number(c.slice(8))}</span>
                {(byDay.get(c) ?? []).slice(0, 4).map((r) => <a key={r.wp_id} className={`ev${r.publication === "published" ? " pub" : " planned"}`} style={r.lifecycle === "cancelled" ? { textDecoration: "line-through" } : undefined} href={link(BASE, sp, { open: String(r.wp_id) })} title={strip(r.title)}>{strip(r.title)}</a>)}
                {(byDay.get(c)?.length ?? 0) > 4 && <a className="small" href={link(BASE, { from: c, to: c, when: "all" })}>+{byDay.get(c)!.length - 4} more</a>}</>}
            </div>
          ))}
        </div></div>
      </>
    );
  }

  const rows = (await sql`select ${EVENT_COLS},
      coalesce((select sum(i.qty) from ticket_order_items i join ticket_orders o on o.id = i.order_id where o.event_wp_id = e.wp_id and o.state = 'confirmed' and o.kind = 'paid'), 0)::int sold,
      coalesce((select sum(i.qty) from ticket_order_items i join ticket_orders o on o.id = i.order_id where o.event_wp_id = e.wp_id and o.state = 'confirmed' and o.kind = 'rsvp'), 0)::int rsvps,
      coalesce((select sum(i.qty) from ticket_order_items i join ticket_orders o on o.id = i.order_id where o.event_wp_id = e.wp_id and o.state = 'confirmed' and o.kind = 'complimentary'), 0)::int comps
    from ${EVENT_FROM} where ${where}
    order by ${sort === "recent" ? sql`coalesce(a.updated_at, e.modified_at) desc nulls last` : sort === "title" ? sql`lower(e.title)` : sql`e.starts_at asc nulls last`}, e.wp_id desc
    limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
  const shown = rows.slice(0, PER);
  return (
    <>
      {filters}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>{viewSwitch}
        {can(staff, "events.edit") && <form action={checkTicketLinks}><input type="hidden" name="return" value={link(BASE, sp)} /><button className="btn-a ghost sm" title="Checks up to 25 upcoming external ticket links">Check ticket links</button></form>}
        {!f.link && <a className="small" href={link(BASE, sp, { link: "broken" })}>Show broken ticket links</a>}
      </div>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No events match these filters." : "No upcoming events."}</b>{filtered ? <a href={BASE}>Clear filters</a> : "Imported and submitted events appear here."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Event &amp; organizer</th><th>Date &amp; location</th><th>Ticketing</th><th>Status</th><th className="num">Tickets / RSVPs</th><th className="num">Capacity</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{shown.map((e) => (
            <tr key={e.wp_id} className={sp.open === String(e.wp_id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(e.wp_id) })}>{strip(e.title)}</a><span className="sub">#{e.wp_id} · {e.organizer ?? "No organizer linked"}{e.category ? ` · ${e.category}` : ""}</span></td>
              <td>{whenLocal(e)}<span className="sub">{e.online ? "Online" : [e.venue, e.city, e.country].filter(Boolean).join(", ") || "No venue"}{e.timezone ? ` · ${e.timezone}` : ""}</span></td>
              <td>{MODE_LABEL[e.ticketing_mode]}{e.ticketing_mode === "external" && e.link_status === "broken" && <span className="sub t-bad">Link broken</span>}{["native", "rsvp"].includes(e.ticketing_mode) && <span className="sub">{SALES_LABEL[e.sales_state]![0]}</span>}</td>
              <td><Pill v={PUB_LABEL[e.publication]} />{e.lifecycle !== "scheduled" && <> <Pill v={LIFECYCLE_LABEL[e.lifecycle]} /></>}</td>
              <td className="num">{e.ticketing_mode === "external" ? <span className="muted" title="Sold on the organizer's site; we don't receive that data">Not tracked</span> : e.ticketing_mode === "none" ? <span className="muted">—</span> : <>{e.sold + e.rsvps}{e.comps ? <span className="sub">+{e.comps} comp</span> : null}</>}</td>
              <td className="num">{e.capacity ?? <span className="muted">—</span>}</td>
              <td className="nowrap"><a href={link(BASE, sp, { open: String(e.wp_id) })}>Open</a></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

type Full = Ev & { types: number; valid_tickets: number; checked_in: number; venue_id: number | null };

async function loadFull(id: string) {
  if (!/^\d{1,12}$/.test(id)) return null;
  const [e] = (await sql`select ${EVENT_COLS}, e.venue_wp_id venue_id,
      (select count(*)::int from ticket_types t where t.event_wp_id = e.wp_id and t.active) types,
      (select count(*)::int from tickets k where k.event_wp_id = e.wp_id and k.status = 'valid') valid_tickets,
      (select count(*)::int from tickets k where k.event_wp_id = e.wp_id and k.checked_in_at is not null) checked_in
    from ${EVENT_FROM} where e.wp_id = ${id}`) as Full[];
  return e ?? null;
}

export async function EventPanel({ id, sp, staff, expanded }: { id: string; sp: SP; staff: Staff; expanded: boolean }) {
  const close = link(BASE, sp, { open: undefined, etab: undefined, expand: undefined });
  const e = await loadFull(id);
  if (!e) return <aside className="panel drawer"><div className="empty"><b>Event not found.</b><a href={close}>Close</a></div></aside>;
  const etab = ["tickets", "checkin", "activity"].includes(sp.etab ?? "") ? sp.etab! : "overview";
  const here = link(BASE, sp);
  const H = () => <><input type="hidden" name="event" value={e.wp_id} /><input type="hidden" name="return" value={here} /></>;
  const tz = e.timezone || "UTC";
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label="Event details">
      <div className="drawer-h">
        <span className="thumb" style={{ width: 52, height: 52 }}>{e.image_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.image_url} alt="" width={52} height={52} style={{ objectFit: "cover", borderRadius: 10 }} /> : <Icon name="calendar" />}</span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Event #{e.wp_id} · {e.organizer ?? "No organizer linked"}</div>
          <h2>{strip(e.title)}</h2>
          <div className="muted small">{whenLocal(e)} ({tz}) · {e.online ? "Online" : [e.venue, e.city, e.country].filter(Boolean).join(", ") || "No venue"}</div>
          <div className="states"><Pill v={PUB_LABEL[e.publication]} /><Pill v={LIFECYCLE_LABEL[e.lifecycle]} /><span className="pill">{MODE_LABEL[e.ticketing_mode]}</span>{["native", "rsvp"].includes(e.ticketing_mode) && <Pill v={SALES_LABEL[e.sales_state]} />}<Pill v={FEE_LABEL[e.listing_fee_state]} /></div>
        </div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Back to list" : "Expand"} title={expanded ? "Back to list" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        {can(staff, "events.edit") && <a className="btn-a sm" href={link(BASE, sp, { edit: String(e.wp_id), open: undefined })}><Icon name="pencil" size={14} /> Edit</a>}
        {e.publication === "published" ? <a className="btn-a ghost sm" href={e.path} target="_blank" rel="noopener"><Icon name="eye" size={14} /> View public page</a> : <span className="btn-a ghost sm" aria-disabled="true" title="The public page appears once the event is published">Preview after publishing</span>}
        <a className="btn-a ghost sm" href={`/manage/support/?q=${encodeURIComponent(strip(e.title).slice(0, 40))}`}><Icon name="headset" size={14} /> Related support</a>
      </div>
      {e.status_reason && <p className="small muted">Status reason: {e.status_reason}</p>}
      <nav className="tabs" aria-label="Event sections">
        {[["overview", "Overview"], ["tickets", `Tickets (${e.valid_tickets})`], ["checkin", "Check-in"], ["activity", "Activity"]].map(([k, t]) => <a key={k} href={link(BASE, sp, { etab: k === "overview" ? undefined : k })} aria-current={etab === k ? "page" : undefined}>{t}</a>)}
      </nav>
      {etab === "overview" && <Overview e={e} />}
      {etab === "overview" && <Actions e={e} staff={staff} H={H} />}
      {etab === "tickets" && <TicketsTab e={e} staff={staff} here={here} />}
      {etab === "checkin" && (
        <>
          <dl className="kv"><dt>Valid tickets</dt><dd>{e.valid_tickets}</dd><dt>Checked in</dt><dd>{e.checked_in}</dd><dt>Not yet arrived</dt><dd>{Math.max(0, e.valid_tickets - e.checked_in)}</dd></dl>
          {e.ticketing_mode === "external" ? <p className="muted small">Attendance for external-ticket events isn&apos;t tracked: the organizer&apos;s ticketing site holds it.</p>
            : <a className="btn-a sm" href={link(BASE, {}, { tab: "checkin", event: String(e.wp_id) })}><Icon name="check" size={14} /> Open check-in for this event</a>}
        </>
      )}
      {etab === "activity" && (
        <>
          <form action={eventNote}><input type="hidden" name="id" value={e.wp_id} /><input type="hidden" name="return" value={here} />
            <div className="field"><label htmlFor="enote">Internal note <span className="muted">(staff only)</span></label><textarea id="enote" name="body" required minLength={2} maxLength={4000} style={{ minHeight: 60 }} /></div>
            <button className="btn-a ghost sm">Add note</button></form>
          <h3>Schedule changes</h3>
          <Changes wp={e.wp_id} tz={tz} />
          <h3>History</h3>
          <RecordTimeline type="event" id={String(e.wp_id)} />
        </>
      )}
    </aside>
  );
}

function Overview({ e }: { e: Full }) {
  const tz = e.timezone || "UTC";
  return (
    <>
      <dl className="kv">
        <dt>Starts</dt><dd>{e.starts_at ? zonedLabel(e.starts_at, tz) : "—"} <span className="muted">({tz})</span></dd>
        <dt>Ends</dt><dd>{e.ends_at ? zonedLabel(e.ends_at, tz) : "Not set"}</dd>
        {e.lifecycle === "rescheduled" && e.original_starts_at && <><dt>Originally</dt><dd>{zonedLabel(e.original_starts_at, tz)}</dd></>}
        <dt>Venue</dt><dd>{e.online ? <>Online{e.online_url ? ` · ${e.online_url}` : ""}</> : e.venue ? <>{e.venue}<span className="sub">{[e.venue_address, e.city, e.region, e.country].filter(Boolean).join(", ")}</span></> : "No venue"}</dd>
        <dt>Category</dt><dd>{e.category || "—"}</dd>
        <dt>Organizer</dt><dd>{e.organizer ? <a href={link(BASE, {}, { tab: "organizers", open: String(e.organizer_id) })}>{e.organizer}</a> : "Not linked"}</dd>
        <dt>Ticketing</dt><dd>{MODE_LABEL[e.ticketing_mode]}{e.ticketing_mode === "external" && <> · <a href={e.external_url} target="_blank" rel="noopener nofollow">{e.external_url.replace(/^https?:\/\//, "").slice(0, 60)}</a> <span className="muted">({e.link_status === "unchecked" ? "not checked" : e.link_status})</span></>}</dd>
        {["native", "rsvp"].includes(e.ticketing_mode) && <><dt>Capacity</dt><dd>{e.capacity ?? "No event-wide cap (each ticket type has its own quantity)"}</dd><dt>Sales</dt><dd>{SALES_LABEL[e.sales_state]![0]}</dd></>}
        <dt>Accessibility</dt><dd>{e.accessibility || <span className="muted">Not provided</span>}</dd>
        <dt>Cancellation policy</dt><dd>{e.cancellation_policy ? <>{e.cancellation_policy} <span className="muted">(version {e.policy_version})</span></> : <span className="muted">Not provided</span>}</dd>
        <dt>Image rights</dt><dd>{e.image_rights}</dd>
        <dt>Source</dt><dd>{e.source}{e.source_url ? <> · <a href={e.source_url} target="_blank" rel="noopener nofollow">source page</a></> : ""}{e.import_batch ? ` · import #${e.import_batch}` : ""}{e.curated.length ? <span className="sub">Staff-edited (protected from imports): {e.curated.join(", ").replace(/_/g, " ")}</span> : null}</dd>
        <dt>Last updated</dt><dd>{when(e.modified_at)}</dd>
      </dl>
      <h3>Description</h3>
      <div className="quote" style={{ maxHeight: 260, overflow: "auto" }}>{plain(e.description_html, 4000) || "No description."}</div>
    </>
  );
}

function Actions({ e, staff, H }: { e: Full; staff: Staff; H: () => React.ReactElement }) {
  const tz = e.timezone || "UTC";
  return (
    <>
      <h3>Actions</h3>
      <div className="row-actions" style={{ flexWrap: "wrap" }}>
        {can(staff, "events.edit") && ["draft", "changes_requested"].includes(e.publication) && <form action={setPublication}><H /><input type="hidden" name="op" value="submit" /><button className="btn-a sm">Submit for review</button></form>}
        {can(staff, "events.publish") && e.publication !== "published" && e.publication !== "archived" && <form action={setPublication}><H /><input type="hidden" name="op" value="publish" /><button className="btn-a sm" data-confirm="Publish this event on the public site?">Approve &amp; publish</button></form>}
        {can(staff, "events.publish") && ["native", "rsvp"].includes(e.ticketing_mode) && e.publication === "published" && e.lifecycle !== "cancelled" && (
          <form action={changeLifecycle} className="filters" style={{ margin: 0 }}><H /><input type="hidden" name="op" value={e.sales_state === "on_sale" ? "close_sales" : "open_sales"} />
            <input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" style={{ width: 160 }} /><button className="btn-a ghost sm">{e.sales_state === "on_sale" ? "Close sales" : "Open sales"}</button></form>
        )}
      </div>
      {can(staff, "events.publish") && (
        <>
          <details className="more"><summary>Request changes or reject</summary>
            <form action={setPublication}><H /><div className="field"><label htmlFor="pr">Reason (shared with the organizer)</label><textarea id="pr" name="reason" required minLength={3} maxLength={1000} style={{ minHeight: 60 }} /></div>
              <div className="row-actions"><button className="btn-a ghost sm" name="op" value="changes">Request changes</button><button className="btn-a wine sm" name="op" value="reject" data-confirm="Reject this event? If its listing fee was paid, a fee refund becomes due.">Reject</button></div></form></details>
          <details className="more"><summary>Reschedule</summary>
            <form action={changeLifecycle}><H /><input type="hidden" name="op" value="reschedule" />
              <p className="small muted">Times are in the event&apos;s zone ({tz}). The original date is kept and shown in the history.</p>
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="rs">New start</label><input id="rs" type="datetime-local" name="starts_local" required defaultValue={utcToZonedInput(e.starts_at, tz)} /></div>
                <div className="field"><label htmlFor="re">New end</label><input id="re" type="datetime-local" name="ends_local" defaultValue={utcToZonedInput(e.ends_at, tz)} /></div>
              </div>
              <div className="field"><label htmlFor="rr">Reason</label><input id="rr" name="reason" required minLength={5} maxLength={1000} /></div>
              <label className="check"><input type="checkbox" name="notify" defaultChecked={e.valid_tickets > 0} /> Message the {e.valid_tickets} ticket holder{e.valid_tickets === 1 ? "" : "s"} (one message each, never repeated on retry)</label>
              <button className="btn-a sm">Reschedule</button></form></details>
          <details className="more"><summary>{e.lifecycle === "cancelled" || e.lifecycle === "postponed" ? "Restore schedule" : "Postpone or cancel"}</summary>
            <form action={changeLifecycle}><H />
              <div className="field"><label htmlFor="cr">Reason</label><input id="cr" name="reason" required minLength={5} maxLength={1000} /></div>
              {e.lifecycle === "cancelled" || e.lifecycle === "postponed" ? <button className="btn-a sm" name="op" value="restore">Restore to scheduled</button> : (
                <>
                  <p className="small muted">Impact: {e.valid_tickets} valid tickets. Cancelling closes sales and opens a refund request for each paid order (Finance approves and records them). Postponing pauses sales; tickets stay valid.</p>
                  <label className="check"><input type="checkbox" name="notify" defaultChecked={e.valid_tickets > 0} /> Message ticket holders</label>
                  <label className="check"><input type="checkbox" name="confirm" /> I understand cancelling can&apos;t be undone for ticket holders who were told</label>
                  <div className="row-actions"><button className="btn-a ghost sm" name="op" value="postpone">Postpone</button><button className="btn-a wine sm" name="op" value="cancel" data-confirm="Cancel this event?">Cancel event</button></div>
                </>
              )}</form></details>
          <details className="more"><summary>Listing fee</summary>
            <form action={setListingFee}><H />
              <p className="small muted">Current: {FEE_LABEL[e.listing_fee_state]![0]}. “Paid” is set only by a recorded payment. Approval and the fee are separate.</p>
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="lf">Set to</label><select id="lf" name="state"><option value="not_required">Not required</option><option value="unpaid">Unpaid</option><option value="waived">Waived</option><option value="refunded">Refund recorded</option></select></div>
                <div className="field"><label htmlFor="lfr">Reason</label><input id="lfr" name="reason" required minLength={5} maxLength={500} /></div>
              </div>
              <button className="btn-a ghost sm">Update fee status</button></form></details>
          <details className="more"><summary>{e.publication === "archived" ? "Restore" : "Archive"}</summary>
            <form action={setPublication}><H /><input type="hidden" name="op" value={e.publication === "archived" ? "restore" : "archive"} />
              <div className="field"><label htmlFor="ar">Reason</label><input id="ar" name="reason" required minLength={3} maxLength={1000} /></div>
              <button className="btn-a ghost sm">{e.publication === "archived" ? "Restore to review" : "Archive event"}</button></form></details>
        </>
      )}
    </>
  );
}

async function Changes({ wp, tz }: { wp: number; tz: string }) {
  const rows = (await sql`select c.kind, c.from_value, c.to_value, c.reason, c.notified, c.created_at, u.name from event_changes c left join "user" u on u.id = c.created_by where c.event_wp_id = ${wp} order by c.created_at desc limit 30`) as { kind: string; from_value: Record<string, string>; to_value: Record<string, string>; reason: string; notified: number; created_at: string; name: string | null }[];
  if (!rows.length) return <p className="muted small">No reschedules, cancellations or sales changes.</p>;
  return <ul className="timeline">{rows.map((r, i) => <li key={i}><b>{r.name ?? "Staff"}</b> {r.kind.replace(/_/g, " ")}{r.kind === "reschedule" ? ` from ${zonedLabel(r.from_value.starts_at ?? null, tz)} to ${zonedLabel(r.to_value.starts_at ?? null, tz)}` : r.kind === "mode_change" ? ` from ${r.from_value.mode} to ${r.to_value.mode}` : ""} · “{r.reason}”{r.notified ? ` · ${r.notified} notified` : ""}<span className="muted">{when(r.created_at)}</span></li>)}</ul>;
}

async function TicketsTab({ e, staff, here }: { e: Full; staff: Staff; here: string }) {
  const tz = e.timezone || "UTC";
  if (e.ticketing_mode === "external") return <div className="empty"><b>Tickets are sold on the organizer&apos;s site.</b>Clicks on the ticket link are referrals. They never become native orders, and their sales are not tracked here.</div>;
  if (e.ticketing_mode === "none") return <div className="empty"><b>No ticketing for this event.</b>Change the ticketing mode in Edit to sell native tickets or take RSVPs.</div>;
  const types = (await sql`select t.*, i.sold, i.rsvps, i.comps, i.held, i.voided, i.checked_in from ticket_types t join ticket_inventory i on i.ticket_type_id = t.id where t.event_wp_id = ${e.wp_id} order by t.id`) as {
    id: number; name: string; kind: string; price_minor: number; currency: string; quantity: number; per_order_limit: number; sales_opens_at: string | null; sales_closes_at: string | null; valid_from: string | null; valid_until: string | null;
    fee_mode: string; restrictions: string; active: boolean; version: number; sold: number; rsvps: number; comps: number; held: number; voided: number; checked_in: number }[];
  const orders = (await sql`select id, kind, state, payment_state, buyer_name, total_minor, currency, created_at from ticket_orders where event_wp_id = ${e.wp_id} order by created_at desc limit 8`) as { id: number; kind: string; state: string; payment_state: string; buyer_name: string; total_minor: number; currency: string; created_at: string }[];
  const manage = can(staff, "tickets.manage");
  const TypeForm = ({ t }: { t?: (typeof types)[number] }) => (
    <form action={saveTicketType}>
      <input type="hidden" name="event" value={e.wp_id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="tz" value={tz} />
      {t && <><input type="hidden" name="type" value={t.id} /><input type="hidden" name="version" value={t.version} /></>}
      <div className="grid g2" style={{ gap: 10 }}>
        <div className="field"><label htmlFor={`tn${t?.id ?? ""}`}>Name</label><input id={`tn${t?.id ?? ""}`} name="name" required maxLength={120} defaultValue={t?.name} /></div>
        <div className="field"><label htmlFor={`tk${t?.id ?? ""}`}>Kind</label><select id={`tk${t?.id ?? ""}`} name="kind" defaultValue={t?.kind ?? (e.ticketing_mode === "rsvp" ? "free" : "paid")}><option value="paid">Paid</option><option value="free">Free (RSVP)</option><option value="complimentary">Complimentary</option></select></div>
        <div className="field"><label htmlFor={`tp${t?.id ?? ""}`}>Price</label><input id={`tp${t?.id ?? ""}`} name="price" inputMode="decimal" defaultValue={t ? (t.price_minor / 100).toFixed(2) : ""} /></div>
        <div className="field"><label htmlFor={`tc${t?.id ?? ""}`}>Currency</label><input id={`tc${t?.id ?? ""}`} name="currency" maxLength={3} defaultValue={t?.currency ?? "usd"} /></div>
        <div className="field"><label htmlFor={`tq${t?.id ?? ""}`}>Quantity</label><input id={`tq${t?.id ?? ""}`} name="quantity" inputMode="numeric" required defaultValue={t?.quantity} /></div>
        <div className="field"><label htmlFor={`tl${t?.id ?? ""}`}>Limit per order</label><input id={`tl${t?.id ?? ""}`} name="per_order_limit" inputMode="numeric" defaultValue={t?.per_order_limit ?? 10} /></div>
        <div className="field"><label htmlFor={`to${t?.id ?? ""}`}>Sales open ({tz})</label><input id={`to${t?.id ?? ""}`} type="datetime-local" name="opens" defaultValue={utcToZonedInput(t?.sales_opens_at ?? null, tz)} /></div>
        <div className="field"><label htmlFor={`tx${t?.id ?? ""}`}>Sales close</label><input id={`tx${t?.id ?? ""}`} type="datetime-local" name="closes" defaultValue={utcToZonedInput(t?.sales_closes_at ?? null, tz)} /></div>
        <div className="field"><label htmlFor={`tv${t?.id ?? ""}`}>Valid from</label><input id={`tv${t?.id ?? ""}`} type="datetime-local" name="valid_from" defaultValue={utcToZonedInput(t?.valid_from ?? null, tz)} /></div>
        <div className="field"><label htmlFor={`tu${t?.id ?? ""}`}>Valid until</label><input id={`tu${t?.id ?? ""}`} type="datetime-local" name="valid_until" defaultValue={utcToZonedInput(t?.valid_until ?? null, tz)} /></div>
        <div className="field"><label htmlFor={`tf${t?.id ?? ""}`}>Platform fee</label><select id={`tf${t?.id ?? ""}`} name="fee_mode" defaultValue={t?.fee_mode ?? "absorb"}><option value="absorb">Organizer absorbs it</option><option value="pass">Added to the buyer&apos;s price</option></select></div>
        <div className="field"><label htmlFor={`tr${t?.id ?? ""}`}>Restrictions</label><input id={`tr${t?.id ?? ""}`} name="restrictions" maxLength={500} defaultValue={t?.restrictions} placeholder="e.g. 18+, ID required" /></div>
      </div>
      {t && <label className="check"><input type="checkbox" name="active" defaultChecked={t.active} /> On sale (inactive types stay valid for issued tickets)</label>}
      <button className="btn-a sm">{t ? "Save ticket type" : "Add ticket type"}</button>
      <p className="small muted">Taxes aren&apos;t calculated by the new app yet. Price changes after tickets are issued need a new ticket type, so past buyers keep their terms.</p>
    </form>
  );
  return (
    <>
      <p className="small muted">Inventory definitions: <b>Sold</b> = confirmed paid tickets; <b>RSVPs</b> = confirmed free registrations; <b>Comp</b> = complimentary; <b>Held</b> = unexpired checkout reservations (15 minutes, released automatically); <b>Available</b> = quantity minus all of those. Refunded or cancelled tickets free no inventory automatically.</p>
      {types.length === 0 ? <div className="empty"><b>No ticket types yet.</b>{manage ? "Add one below." : "Someone with Manage Ticket Inventory can add them."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Type</th><th className="num">Qty</th><th className="num">Sold</th><th className="num">RSVPs</th><th className="num">Comp</th><th className="num">Held</th><th className="num">Available</th><th className="num">Voided</th><th className="num">In</th></tr></thead>
          <tbody>{types.map((t) => (
            <tr key={t.id}><td><b>{t.name}</b><span className="sub">{t.kind === "paid" ? money(t.price_minor, t.currency) : t.kind === "free" ? "Free" : "Complimentary"}{t.active ? "" : " · not on sale"}{t.sales_closes_at ? ` · sales close ${zonedLabel(t.sales_closes_at, tz)}` : ""}</span></td>
              <td className="num">{t.quantity}</td><td className="num">{t.sold}</td><td className="num">{t.rsvps}</td><td className="num">{t.comps}</td><td className="num">{t.held}</td>
              <td className="num"><b>{Math.max(0, t.quantity - t.sold - t.rsvps - t.comps - t.held)}</b></td><td className="num">{t.voided}</td><td className="num">{t.checked_in}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {manage && types.map((t) => <details key={t.id} className="more"><summary>Edit {t.name}</summary><TypeForm t={t} /></details>)}
      {manage && <details className="more"><summary>Add a ticket type</summary><TypeForm /></details>}
      {manage && types.some((t) => t.kind !== "paid") && (
        <details className="more"><summary>Issue complimentary tickets or RSVPs</summary>
          <form action={issueTickets}><input type="hidden" name="event" value={e.wp_id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="nonce" value={randomUUID()} />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="it">Ticket type</label><select id="it" name="type">{types.filter((t) => t.kind !== "paid").map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
              <div className="field"><label htmlFor="iq">Quantity</label><input id="iq" name="qty" inputMode="numeric" defaultValue={1} /></div>
              <div className="field"><label htmlFor="ih">Attendee name</label><input id="ih" name="holder" required maxLength={120} /></div>
              <div className="field"><label htmlFor="ie">Email <span className="muted">(optional)</span></label><input id="ie" name="email" type="email" maxLength={200} /></div>
            </div>
            <button className="btn-a sm">Issue</button><p className="small muted">Uses the same capacity checks as checkout. Paid tickets can only come from a confirmed payment.</p></form></details>
      )}
      <h3>Recent orders</h3>
      {orders.length === 0 ? <p className="muted small">No orders yet.</p> : <ul className="list">{orders.map((o) => <li key={o.id}><span className="grow"><a href={link(BASE, {}, { tab: "orders", open: String(o.id) })}><b>Order #{o.id}</b></a><span>{o.kind} · {o.state} · {o.payment_state.replace(/_/g, " ")} · {day(o.created_at)}</span></span><b>{o.kind === "paid" ? money(o.total_minor, o.currency) : "—"}</b></li>)}</ul>}
    </>
  );
}

export async function EventForm({ sp, staff, expanded }: { sp: SP; staff: Staff; expanded: boolean }) {
  const editing = sp.edit && /^\d{1,12}$/.test(sp.edit) ? sp.edit : null;
  const e = editing ? await loadFull(editing) : null;
  const close = link(BASE, sp, { new: undefined, edit: undefined, expand: undefined, open: editing ?? undefined });
  if (editing && !e) return <aside className="panel drawer"><div className="empty"><b>Event not found.</b><a href={close}>Close</a></div></aside>;
  const [organizers, venues] = await Promise.all([
    sql`select id, name, restricted from event_organizers order by name limit 300` as unknown as Promise<{ id: number; name: string; restricted: boolean }[]>,
    sql`select wp_id, name, city, country from venues order by name limit 1000` as unknown as Promise<{ wp_id: number; name: string; city: string; country: string }[]>,
  ]);
  const tz = e?.timezone || "America/Chicago";
  const datesLocked = e?.publication === "published";
  const here = link(BASE, sp);
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label={editing ? "Edit event" : "Create event"}>
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">{editing ? `Event #${editing}` : "New event"}</div><h2>{editing ? "Edit event" : "Create event"}</h2></div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Smaller view" : "Expand"} title={expanded ? "Smaller view" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <form action={saveEvent} data-warn>
        <input type="hidden" name="return" value={here} />
        {e && <><input type="hidden" name="event" value={e.wp_id} /><input type="hidden" name="version" value={e.version} /></>}
        <div className="field"><label htmlFor="et">Title</label><input id="et" name="title" required minLength={3} maxLength={200} defaultValue={e ? strip(e.title) : ""} /></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="ec">Category</label><input id="ec" name="category" maxLength={80} defaultValue={e?.category} list="ev-cats" /></div>
          <div className="field"><label htmlFor="eo">Organizer</label><select id="eo" name="organizer_id" defaultValue={e?.organizer_id ?? ""}><option value="">Not linked</option>{organizers.map((o) => <option key={o.id} value={o.id} disabled={o.restricted && o.id !== e?.organizer_id}>{o.name}{o.restricted ? " (restricted)" : ""}</option>)}</select></div>
        </div>
        <datalist id="ev-cats">{["Music & Nightlife", "Community", "Business & Networking", "Faith", "Arts & Culture", "Food & Drink", "Education", "Family", "Sports"].map((c) => <option key={c} value={c} />)}</datalist>
        <fieldset className="field"><legend>When</legend>
          {datesLocked ? <p className="small muted">This event is published, so dates change through <b>Reschedule</b> (which keeps the original date and can notify ticket holders). Current start: {e?.starts_at ? zonedLabel(e.starts_at, tz) : "—"}.</p> : (
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="es">Start</label><input id="es" type="datetime-local" name="starts_local" required defaultValue={utcToZonedInput(e?.starts_at ?? null, tz)} /></div>
              <div className="field"><label htmlFor="ee">End</label><input id="ee" type="datetime-local" name="ends_local" defaultValue={utcToZonedInput(e?.ends_at ?? null, tz)} /></div>
            </div>
          )}
          <div className="field"><label htmlFor="ez">Time zone (IANA)</label><select id="ez" name="timezone" defaultValue={ZONES.includes(tz as (typeof ZONES)[number]) ? tz : "UTC"}>{ZONES.map((z) => <option key={z} value={z}>{z}</option>)}</select></div>
        </fieldset>
        <fieldset className="field"><legend>Where</legend>
          <label className="check"><input type="checkbox" name="online" defaultChecked={e?.online} /> Online event</label>
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="ev">Venue</label><select id="ev" name="venue_id" defaultValue={e?.venue_id ?? ""}><option value="">Choose a venue…</option>{venues.map((v) => <option key={v.wp_id} value={v.wp_id}>{v.name}{v.city ? `, ${v.city}` : ""}{v.country ? ` (${v.country})` : ""}</option>)}</select></div>
            <div className="field"><label htmlFor="eu">Online link <span className="muted">(if online)</span></label><input id="eu" name="online_url" maxLength={500} defaultValue={e?.online_url} placeholder="https://" /></div>
          </div>
        </fieldset>
        <div className="field"><label htmlFor="ed">Description</label><textarea id="ed" name="description" required minLength={20} maxLength={20000} defaultValue={e ? plain(e.description_html, 20000) : ""} style={{ minHeight: 120 }} /></div>
        <fieldset className="field"><legend>Ticketing</legend>
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="em">Mode</label><select id="em" name="ticketing_mode" defaultValue={e?.ticketing_mode ?? "external"}>{Object.entries(MODE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div className="field"><label htmlFor="ecap">Capacity <span className="muted">(native/RSVP)</span></label><input id="ecap" name="capacity" inputMode="numeric" defaultValue={e?.capacity ?? ""} /></div>
          </div>
          <div className="field"><label htmlFor="ex">External ticket link <span className="muted">(external mode)</span></label><input id="ex" name="external_url" maxLength={500} defaultValue={e?.external_url} placeholder="https://" /></div>
          <span className="hint">External: tickets are sold elsewhere; no checkout here and no sales tracked. Free RSVP: needs a capacity. Native: add ticket types after saving.</span>
          {e && e.valid_tickets > 0 && (
            <div className="banner small" style={{ marginTop: 8 }}>Impact review: {e.valid_tickets} valid tickets exist. Changing the mode keeps them valid but changes how new attendees register.
              <label className="check"><input type="checkbox" name="confirm_mode" /> I&apos;ve reviewed the impact</label>
              <input name="mode_reason" maxLength={500} placeholder="Reason for changing the mode" aria-label="Reason for changing the ticketing mode" /></div>
          )}
        </fieldset>
        <div className="field"><label htmlFor="eac">Accessibility information</label><textarea id="eac" name="accessibility" maxLength={2000} defaultValue={e?.accessibility} style={{ minHeight: 50 }} /></div>
        <div className="field"><label htmlFor="ecp">Cancellation and refund policy</label><textarea id="ecp" name="cancellation_policy" maxLength={2000} defaultValue={e?.cancellation_policy} style={{ minHeight: 50 }} /><span className="hint">Changing it creates a new policy version; past orders keep the version they bought under.</span></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="ei">Image link</label><input id="ei" name="image_url" maxLength={500} defaultValue={e?.image_url ?? ""} placeholder="https://" /></div>
          <div className="field"><label htmlFor="eir">Image rights</label><select id="eir" name="image_rights" defaultValue={e?.image_rights ?? "unknown"}><option value="unknown">Unknown</option><option value="organizer">Supplied by organizer</option><option value="licensed">Licensed</option><option value="own">Our own</option><option value="illustrative">Illustrative only</option></select></div>
        </div>
        <div className="row-actions"><button className="btn-a">{editing ? "Save changes" : "Create draft"}</button><a className="btn-a ghost" href={close}>Cancel</a></div>
        <p className="small muted">{editing ? "Edited fields are protected from future imports." : "New events start as drafts and need review before they appear publicly."} {staff.name} will be recorded as the editor.</p>
      </form>
    </aside>
  );
}
