import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, ROLE_LABEL, PUB_LABEL } from "@/lib/admin/events";
import { saveOrganizer, organizerTeam, restrictOrganizer } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const VERIFY: Record<string, [string, string]> = { unverified: ["Unverified", "muted"], pending: ["Verification pending", "warn"], verified: ["Verified", "ok"] };
const ONBOARD: Record<string, [string, string]> = { not_started: ["Payments not set up", "muted"], pending: ["Payment setup pending", "warn"], complete: ["Payments ready", "ok"], restricted: ["Payments restricted", "bad"] };
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
type Org = { id: number; name: string; user_id: string | null; member: string | null; listing_wp_id: number | null; public_email: string; verification: string; ticketing_eligible: boolean;
  payment_onboarding: string; restricted: boolean; restriction_reason: string; version: number; created_at: string; events: number; upcoming: number };

export async function Organizers({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const v = VERIFY[sp.verify ?? ""] ? sp.verify! : "";
  const rows = (await sql`select o.*, u.name member,
      (select count(*)::int from event_admin a where a.organizer_id = o.id) events,
      (select count(*)::int from event_admin a join events e on e.wp_id = a.event_wp_id where a.organizer_id = o.id and e.starts_at >= now()) upcoming
    from event_organizers o left join "user" u on u.id = o.user_id
    where (${q} = '' or o.name ilike ${`%${q}%`} or o.id::text = ${q}) and (${v} = '' or o.verification = ${v}) and (${sp.restricted !== "1"} or o.restricted)
    order by lower(o.name) limit ${PER + 1} offset ${(page - 1) * PER}`) as Org[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <form className="filters" method="get" style={{ flex: 1 }}><input type="hidden" name="tab" value="organizers" />
          <input type="search" name="q" defaultValue={q} placeholder="Organizer name or ID" aria-label="Search organizers" />
          <select name="verify" defaultValue={v} aria-label="Verification"><option value="">Any verification</option>{Object.entries(VERIFY).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
          <label className="check"><input type="checkbox" name="restricted" value="1" defaultChecked={sp.restricted === "1"} /> Restricted only</label>
          <button className="btn-a ghost">Apply</button>
        </form>
        {can(staff, "organizers.manage") && <a className="btn-a sm" href={link(BASE, { tab: "organizers" }, { open: "new" })}><Icon name="plus" size={14} /> Add organizer</a>}
      </div>
      <p className="small muted">WordPress had no organizer records, so this list starts empty and fills as organizers are added or submit events. Linking events to organizers is done from each event&apos;s Edit form.</p>
      {shown.length === 0 ? <div className="empty"><b>{q || v ? "No organizers match." : "No organizers yet."}</b>{can(staff, "organizers.manage") ? "Use Add organizer to create one." : ""}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Organizer</th><th>Verification</th><th>Ticketing</th><th>Payments</th><th className="num">Events</th><th>Added</th></tr></thead>
          <tbody>{shown.map((o) => (
            <tr key={o.id} className={sp.open === String(o.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(o.id) })}>{o.name}</a><span className="sub">#{o.id}{o.member ? ` · account: ${o.member}` : " · no linked account"}{o.restricted ? " · restricted" : ""}</span></td>
              <td><Pill v={VERIFY[o.verification]} /></td>
              <td>{o.ticketing_eligible ? <span className="pill ok">Eligible</span> : <span className="pill muted">Not eligible</span>}</td>
              <td><Pill v={ONBOARD[o.payment_onboarding]} /></td>
              <td className="num">{o.events}<span className="sub">{o.upcoming} upcoming</span></td>
              <td>{day(o.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

export async function OrganizerPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const here = link(BASE, sp);
  const manage = can(staff, "organizers.manage");
  const isNew = id === "new";
  const [o] = !isNew && /^\d{1,12}$/.test(id) ? ((await sql`select o.*, u.name member, 0 events, 0 upcoming from event_organizers o left join "user" u on u.id = o.user_id where o.id = ${id}`) as Org[]) : [];
  if (!isNew && !o) return <aside className="panel drawer"><div className="empty"><b>Organizer not found.</b><a href={close}>Close</a></div></aside>;
  if (isNew && !manage) return <aside className="panel drawer"><div className="empty"><b>You can&apos;t add organizers.</b><a href={close}>Close</a></div></aside>;
  const [events, team, money_] = o ? await Promise.all([
    sql`select e.wp_id, e.title, e.starts_at, a.publication from event_admin a join events e on e.wp_id = a.event_wp_id where a.organizer_id = ${o.id} order by e.starts_at desc limit 30` as unknown as Promise<{ wp_id: number; title: string; starts_at: string; publication: string }[]>,
    sql`select t.role, t.added_at, u.id, u.name, u.email from event_organizer_team t join "user" u on u.id = t.user_id where t.organizer_id = ${o.id} order by u.name` as unknown as Promise<{ role: string; added_at: string; id: string; name: string; email: string }[]>,
    can(staff, "finance.view") ? sql`select t.currency, sum(t.total_minor - t.platform_fee_minor - t.tax_minor)::bigint owed, sum(t.platform_fee_minor)::bigint fee from ticket_orders t join event_admin a on a.event_wp_id = t.event_wp_id
      where a.organizer_id = ${o.id} and t.kind = 'paid' and t.state = 'confirmed' and t.payment_state in ('paid','partially_refunded') group by t.currency` as unknown as Promise<{ currency: string; owed: number; fee: number }[]> : Promise.resolve(null),
  ]) : [[], [], null];
  const H = () => <><input type="hidden" name="organizer" value={o?.id ?? ""} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Organizer details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">{o ? `Organizer #${o.id}` : "New organizer"}</div>
          <h2>{o ? o.name : "Add organizer"}</h2>
          {o && <div className="states"><Pill v={VERIFY[o.verification]} /><Pill v={ONBOARD[o.payment_onboarding]} />{o.ticketing_eligible ? <span className="pill ok">Ticketing eligible</span> : <span className="pill muted">Not ticketing eligible</span>}{o.restricted && <span className="pill bad">Restricted</span>}</div>}
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      {o?.restricted && <div className="banner bad small">Restricted: {o.restriction_reason}. No new events or ticketing; existing tickets stay valid.</div>}
      {o && (
        <dl className="kv">
          <dt>Linked account</dt><dd>{o.member ?? "None"}</dd>
          <dt>Public email</dt><dd>{o.public_email || "—"}</dd>
          <dt>Directory listing</dt><dd>{o.listing_wp_id ? <a href={`/manage/directory/?open=${o.listing_wp_id}`}>Listing #{o.listing_wp_id}</a> : "Not linked"}</dd>
          <dt>Payment setup</dt><dd>{ONBOARD[o.payment_onboarding]![0]} <span className="muted">(reported by the payment provider; Stripe Connect isn&apos;t connected to the new app yet)</span></dd>
          {money_ && <><dt>Organizer share of paid orders</dt><dd>{money_.length === 0 ? "None" : money_.map((m) => `${money(m.owed, m.currency)} owed · ${money(m.fee, m.currency)} our fees`).join(" · ")}<span className="sub">Owed to the organizer; never counted as platform revenue. Payouts aren&apos;t released from this page.</span></dd></>}
        </dl>
      )}
      {manage && (
        <details className="more" open={isNew}><summary>{o ? "Edit details" : "Details"}</summary>
          <form action={saveOrganizer} data-warn><H />{o && <input type="hidden" name="version" value={o.version} />}
            <div className="field"><label htmlFor="on">Name</label><input id="on" name="name" required minLength={2} maxLength={160} defaultValue={o?.name} /></div>
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="om">Member account <span className="muted">(email or username)</span></label><input id="om" name="member" maxLength={120} placeholder={o?.member ? "Leave blank to keep" : ""} /></div>
              <div className="field"><label htmlFor="oe">Public email</label><input id="oe" name="public_email" type="email" maxLength={200} defaultValue={o?.public_email} /></div>
              <div className="field"><label htmlFor="ol">Directory listing ID</label><input id="ol" name="listing" inputMode="numeric" defaultValue={o?.listing_wp_id ?? ""} /></div>
              <div className="field"><label htmlFor="ov">Verification</label><select id="ov" name="verification" defaultValue={o?.verification ?? "unverified"}>{Object.entries(VERIFY).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
            </div>
            <div className="field"><label htmlFor="ovn">How was it verified? <span className="muted">(needed for Verified)</span></label><input id="ovn" name="verification_note" maxLength={500} /></div>
            <label className="check"><input type="checkbox" name="ticketing_eligible" defaultChecked={o?.ticketing_eligible} /> Eligible to sell native tickets</label>
            <button className="btn-a sm">{o ? "Save organizer" : "Add organizer"}</button>
          </form></details>
      )}
      {o && (
        <>
          <h3>Team</h3>
          <p className="small muted">Scoped roles see only this organizer&apos;s events. Check-in staff can scan tickets but don&apos;t see buyer emails, payments or refunds.</p>
          {team.length === 0 ? <p className="muted small">No team members.</p> : <ul className="list">{team.map((t) => <li key={t.id}><span className="grow"><b>{t.name}</b><span>{ROLE_LABEL[t.role]} · added {day(t.added_at)}</span></span>
            {manage && <form action={organizerTeam}><H /><input type="hidden" name="op" value="remove" /><input type="hidden" name="member" value={t.id} /><button className="btn-a ghost sm">Remove</button></form>}</li>)}</ul>}
          {manage && (
            <form action={organizerTeam} className="filters"><H /><input type="hidden" name="op" value="add" />
              <input name="member" required placeholder="Member email or username" aria-label="Member" />
              <select name="role" aria-label="Role">{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <button className="btn-a ghost sm">Add</button></form>
          )}
          <h3>Events ({events.length})</h3>
          {events.length === 0 ? <p className="muted small">No events linked.</p> : <ul className="list">{events.map((e) => <li key={e.wp_id}><span className="grow"><a href={link(BASE, {}, { open: String(e.wp_id) })}><b>{strip(e.title)}</b></a><span>{day(e.starts_at)}</span></span><Pill v={PUB_LABEL[e.publication]} /></li>)}</ul>}
          {manage && (
            <details className="more"><summary>{o.restricted ? "Lift restriction" : "Restrict organizer"}</summary>
              <form action={restrictOrganizer}><H /><input type="hidden" name="op" value={o.restricted ? "unrestrict" : "restrict"} />
                <div className="field"><label htmlFor="orr">Reason</label><input id="orr" name="reason" required minLength={5} maxLength={500} /></div>
                <button className={`btn-a sm ${o.restricted ? "" : "wine"}`}>{o.restricted ? "Lift restriction" : "Restrict"}</button></form></details>
          )}
          <h3>History</h3>
          <RecordTimeline type="event" id={`organizer:${o.id}`} />
        </>
      )}
    </aside>
  );
}
