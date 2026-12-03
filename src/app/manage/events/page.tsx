import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { day } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";

export const metadata: Metadata = { title: "Events & Ticketing" };
type SP = { tab?: string; q?: string; page?: string };
const PER = 30;

export default async function Events({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCap("directory.manage", "/manage/events/");
  const sp = await searchParams;
  const tab = ["upcoming", "past", "organizers", "orders", "checkin", "refunds", "imports"].includes(sp.tab ?? "") ? sp.tab! : "upcoming";
  const q = (sp.q ?? "").slice(0, 80);
  const page = pageNum(sp.page);
  const [c] = (await sql`select count(*) filter (where starts_at >= now())::int upcoming, count(*) filter (where starts_at < now() and coalesce(ends_at, starts_at) < now())::int past,
    count(*) filter (where website <> '')::int external, count(*) filter (where timezone is null or timezone = '')::int no_tz from events where status = 'publish'`) as { upcoming: number; past: number; external: number; no_tz: number }[];
  const rows = ["upcoming", "past"].includes(tab) ? ((await sql`select e.wp_id, e.title, e.path, e.starts_at, e.start_local, e.timezone, e.cost, e.website, v.name venue, v.city, v.country
    from events e left join venues v on v.wp_id = e.venue_wp_id where e.status = 'publish' and ${tab === "upcoming"} = (e.starts_at >= now()) and (${q} = '' or e.title ilike ${"%" + q + "%"} or v.city ilike ${"%" + q + "%"})
    order by e.starts_at ${tab === "upcoming" ? sql`asc` : sql`desc`} limit ${PER + 1} offset ${(page - 1) * PER}`) as { wp_id: number; title: string; path: string; starts_at: string; start_local: string | null; timezone: string | null; cost: string; website: string; venue: string | null; city: string | null; country: string | null }[]) : [];
  return (
    <>
      <div className="adm-head"><div><h1>Events &amp; Ticketing</h1><p>Imported and submitted events. External ticket links are referrals, not Tokunbo ticket sales.</p></div></div>
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="calendar" /></span><span><span className="lbl">Upcoming</span><span className="val">{c!.upcoming}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="calendar" /></span><span><span className="lbl">Past, still published</span><span className="val">{c!.past}</span><span className="sub">Kept for search; hidden from the events page</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="external" /></span><span><span className="lbl">External ticket links</span><span className="val">{c!.external}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="alert" /></span><span><span className="lbl">Missing time zone</span><span className="val">{c!.no_tz}</span></span></div>
      </section>
      <section className="panel">
        <nav className="tabs">{[["upcoming", "Upcoming"], ["past", "Past"], ["organizers", "Organizers"], ["orders", "Ticket orders"], ["checkin", "Check-in"], ["refunds", "Refunds"], ["imports", "Imports"]].map(([k, l]) => (
          <a key={k} href={link("/manage/events/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
        {["upcoming", "past"].includes(tab) ? (
          <>
            <form className="filters" method="get"><input type="hidden" name="tab" value={tab} /><input type="search" name="q" defaultValue={q} placeholder="Search title or city" aria-label="Search events" /><button className="btn-a ghost">Search</button></form>
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Event</th><th>When (venue time)</th><th>Tickets</th><th></th></tr></thead>
              <tbody>{rows.slice(0, PER).map((e) => (
                <tr key={e.wp_id}><td><span className="ttl" dangerouslySetInnerHTML={{ __html: e.title }} /><span className="sub">{[e.venue, e.city, e.country].filter(Boolean).join(", ") || "No venue"}</span></td>
                  <td>{e.start_local ?? day(e.starts_at)}<span className="sub">{e.timezone || "no time zone"}</span></td>
                  <td>{e.website ? <span className="pill muted">External link</span> : e.cost ? e.cost : <span className="muted">Free / not set</span>}</td>
                  <td style={{ whiteSpace: "nowrap" }}><a href={e.path} target="_blank" rel="noopener">View</a> · <a href={`https://tokunbocentral.com/wp-admin/post.php?post=${e.wp_id}&action=edit`} target="_blank" rel="noopener">Edit in WordPress</a></td></tr>
              ))}</tbody></table></div>
            <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/events/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/events/", sp, { page: String(page + 1) })}>Next</a>}</div>
          </>
        ) : (
          <div className="empty"><b>Native ticketing still runs on WordPress.</b>Ticket orders, organizer dashboards, QR check-in and refunds use Stripe Connect in Snippets 180, 181, 185 and 193. No ticket orders exist in the export yet. These tabs switch on when ticketing moves; external-ticket events will never be counted as ticket revenue.</div>
        )}
      </section>
    </>
  );
}
