import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { ago, day, plain } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { setListingStatus, setVerified } from "./actions";

export const metadata: Metadata = { title: "Directory & Claims" };
type SP = { tab?: string; q?: string; status?: string; country?: string; page?: string; open?: string; ok?: string; err?: string };
const PER = 30;
const DIRS: Record<string, string> = { businesses: "business", churches: "church", mosques: "mosque" };

export default async function Directory({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCap("directory.manage", "/manage/directory/");
  const sp = await searchParams;
  const tab = ["businesses", "churches", "mosques", "claims", "reviews", "duplicates", "corrections", "imports"].includes(sp.tab ?? "") ? sp.tab! : "businesses";
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").slice(0, 80);
  const here = link("/manage/directory/", sp);
  const [stats] = (await sql`select count(*) filter (where status = 'publish')::int live, count(*) filter (where status = 'draft')::int drafts,
    count(*) filter (where verified_at <> '')::int verified, count(*) filter (where owner_wp_user is not null)::int claimed,
    (select count(*)::int from listing_claims where status in ('pending','needs_evidence')) open_claims from listings`) as { live: number; drafts: number; verified: number; claimed: number; open_claims: number }[];
  const openId = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;

  return (
    <>
      <div className="adm-head"><div><h1>Directory &amp; Claims</h1><p>One directory engine with business, church and mosque views. Verification and paid tier are separate.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="book" /></span><span><span className="lbl">Live listings</span><span className="val">{stats!.live}</span><span className="sub">{stats!.drafts} drafts waiting</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="check" /></span><span><span className="lbl">Verified</span><span className="val">{stats!.verified}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="users" /></span><span><span className="lbl">Claimed</span><span className="val">{stats!.claimed}</span><span className="sub">Claim rate {stats!.live ? ((stats!.claimed / stats!.live) * 100).toFixed(1) : 0}%</span></span></div>
        <a className="panel kpi" href="/manage/inbox/?type=claim"><span className="ico"><Icon name="inbox" /></span><span><span className="lbl">Open claims</span><span className="val">{stats!.open_claims}</span></span></a>
      </section>
      <div className={openId ? "split" : ""}>
        <section className="panel">
          <nav className="tabs">{[["businesses", "Businesses"], ["churches", "Churches"], ["mosques", "Mosques"], ["claims", "Claims"], ["reviews", "Reviews"], ["duplicates", "Duplicates"], ["corrections", "Corrections"], ["imports", "Imports"]].map(([k, l]) => (
            <a key={k} href={link("/manage/directory/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
          {DIRS[tab] ? <Listings dir={DIRS[tab]!} sp={sp} q={q} page={page} openId={openId} /> : tab === "claims" ? <Claims /> : tab === "duplicates" ? <Duplicates /> : tab === "reviews" ? (
            <div className="empty"><b>Member reviews</b>Reviews wait for approval in the Approval Inbox, or on the original page. <a href="/manage/inbox/?type=review">Open reviews in the inbox</a> · <a href="/manage/reviews/">Classic review list</a></div>
          ) : tab === "corrections" ? (
            <div className="empty"><b>No correction requests yet.</b>The “suggest a correction” form still runs on WordPress (business-tip form, 0 entries). Corrections will queue here when it moves.</div>
          ) : (
            <div className="empty"><b>Imports</b>Listings were copied from WordPress with their original ids and addresses (db/010). Each keeps its WordPress id, so re-running the import updates rather than duplicates. Bulk CSV import with preview is a later step.</div>
          )}
        </section>
        {openId && <ListingPanel id={openId} close={link("/manage/directory/", sp, { open: undefined })} here={here} />}
      </div>
    </>
  );
}

async function Listings({ dir, sp, q, page, openId }: { dir: string; sp: SP; q: string; page: number; openId: string | null }) {
  const st = ["publish", "draft", "trash"].includes(sp.status ?? "") ? sp.status! : "";
  const rows = (await sql`select wp_id, name, category, city, country, status, tier, verified_at, owner_wp_user, featured_until, recommendations, modified_at,
      (select count(*)::int from listing_reviews r where r.listing_wp_id = l.wp_id and r.status = 'approved') reviews
    from listings l where directory = ${dir}::directory_kind and (${st} = '' or status = ${st}) and (${q} = '' or name ilike ${"%" + q + "%"} or city ilike ${"%" + q + "%"})
      and (${sp.country ?? ""} = '' or country = ${sp.country ?? ""})
    order by (status = 'draft') desc, modified_at desc nulls last limit ${PER + 1} offset ${(page - 1) * PER}`) as { wp_id: number; name: string; category: string; city: string; country: string; status: string; tier: string; verified_at: string; owner_wp_user: number | null; featured_until: string; recommendations: number; modified_at: string; reviews: number }[];
  const countries = (await sql`select country, count(*)::int n from listings where directory = ${dir}::directory_kind and country <> '' group by country order by n desc limit 40`) as { country: string; n: number }[];
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value={sp.tab ?? "businesses"} />
        <input type="search" name="q" defaultValue={q} placeholder="Search name or city" aria-label="Search listings" />
        <select name="status" defaultValue={st} aria-label="Status"><option value="">Any status</option><option value="publish">Live</option><option value="draft">Draft</option><option value="trash">Trash</option></select>
        <select name="country" defaultValue={sp.country ?? ""} aria-label="Country"><option value="">All countries</option>{countries.map((c) => <option key={c.country} value={c.country}>{c.country} ({c.n})</option>)}</select>
        <button className="btn-a ghost">Filter</button></form>
      {rows.length === 0 ? <div className="empty"><b>No listings match.</b></div> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Listing</th><th>State</th><th>Verification</th><th>Tier</th><th>Updated</th></tr></thead>
          <tbody>{rows.slice(0, PER).map((l) => (
            <tr key={l.wp_id} className={openId === String(l.wp_id) ? "sel" : undefined}>
              <td><a className="ttl" href={link("/manage/directory/", sp, { open: String(l.wp_id) })} dangerouslySetInnerHTML={{ __html: l.name }} /><span className="sub">{l.category || "—"} · {[l.city, l.country].filter(Boolean).join(", ")} · {l.recommendations} recs · {l.reviews} reviews</span></td>
              <td><span className={`pill ${l.status === "publish" ? "ok" : l.status === "draft" ? "warn" : "muted"}`}>{l.status === "publish" ? "Live" : l.status}</span></td>
              <td>{l.verified_at ? <span className="pill ok">Verified</span> : l.owner_wp_user ? <span className="pill">Claimed</span> : <span className="pill muted">Unclaimed</span>}</td>
              <td>{l.tier || "free"}{l.featured_until && <span className="sub">Featured to {l.featured_until}</span>}</td>
              <td>{l.modified_at ? day(l.modified_at) : "—"}</td>
            </tr>
          ))}</tbody></table></div>
      )}
      <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/directory/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/directory/", sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function Claims() {
  const rows = (await sql`select c.id, c.status, c.kind, c.received_at, c.paid_at, c.fee, l.name, u.name claimant from listing_claims c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.user_id order by c.received_at desc limit 100`) as { id: number; status: string; kind: string; received_at: string; paid_at: string | null; fee: string | null; name: string | null; claimant: string | null }[];
  if (!rows.length) return <div className="empty"><b>No claims yet.</b></div>;
  return (
    <table className="tbl"><thead><tr><th>Claim</th><th>Claimant</th><th>Payment</th><th>Status</th></tr></thead>
      <tbody>{rows.map((c) => <tr key={c.id}><td><a className="ttl" href={`/manage/inbox/?tab=${["approved", "rejected", "withdrawn"].includes(c.status) ? "completed" : "all"}&open=claim:${c.id}`} dangerouslySetInnerHTML={{ __html: c.name ?? "Listing" }} /><span className="sub">{c.kind} · {ago(c.received_at)}</span></td>
        <td>{c.claimant ?? "—"}</td><td>{c.paid_at ? <span className="pill ok">Paid</span> : c.fee ? <span className="pill warn">Unpaid ${c.fee}</span> : "—"}</td><td><span className="pill muted">{c.status.replace("_", " ")}</span></td></tr>)}</tbody></table>
  );
}

async function Duplicates() {
  const rows = (await sql`select lower(name) k, directory::text directory, city, count(*)::int n, array_agg(wp_id order by wp_id) ids, min(name) name
    from listings where status <> 'trash' group by lower(name), directory, city having count(*) > 1 order by n desc limit 50`) as { k: string; directory: string; city: string; n: number; ids: number[]; name: string }[];
  if (!rows.length) return <div className="empty"><b>No duplicate candidates.</b>Listings with the same name in the same city show here.</div>;
  return (
    <>
      <p className="muted small">Same name, directory and city. Merging (with reviews, ownership and a redirect kept) is a later step; for now unpublish the weaker copy from its panel.</p>
      <table className="tbl"><thead><tr><th>Name</th><th>Where</th><th>Copies</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.k + r.city + r.directory}><td dangerouslySetInnerHTML={{ __html: r.name }} /><td>{r.directory} · {r.city || "no city"}</td>
          <td>{r.ids.map((id) => <a key={id} href={`/manage/directory/?tab=${({ business: "businesses", church: "churches", mosque: "mosques" } as Record<string, string>)[r.directory]}&open=${id}`} style={{ marginRight: 8 }}>#{id}</a>)}</td></tr>)}</tbody></table>
    </>
  );
}

async function ListingPanel({ id, close, here }: { id: string; close: string; here: string }) {
  const [l] = (await sql`select l.*, u.name owner_name, u.id owner_id from listings l left join "user" u on u."wpUserId" = l.owner_wp_user where l.wp_id = ${id}`) as Record<string, string | number | null>[];
  if (!l) return <aside className="panel drawer"><p>Listing not found.</p></aside>;
  const H = () => <><input type="hidden" name="listing" value={id} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Listing">
      <div className="drawer-h"><div><div className="muted small">{String(l.directory)} · WordPress #{id}</div><h2 dangerouslySetInnerHTML={{ __html: String(l.name) }} />
        <div className="muted small"><a href={String(l.path)} target="_blank" rel="noopener">{String(l.path)}</a></div></div>
        <div className="x"><a href={close} aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <div className="states"><span className={`pill ${l.status === "publish" ? "ok" : "warn"}`}>{l.status === "publish" ? "Live" : String(l.status)}</span>
        {l.verified_at ? <span className="pill ok">Verified {String(l.verified_at)}</span> : <span className="pill muted">Not verified</span>}<span className="pill muted">Tier: {String(l.tier || "free")}</span></div>
      <dl className="kv">
        <dt>Category</dt><dd>{String(l.category || "—")}</dd>
        <dt>Location</dt><dd>{[l.city, l.state, l.country].filter(Boolean).join(", ")}{l.lat ? <span className="muted"> · {Number(l.lat).toFixed(3)}, {Number(l.lon).toFixed(3)}</span> : null}</dd>
        <dt>Owner</dt><dd>{l.owner_id ? <a href={`/manage/members/?open=${l.owner_id}`}>{String(l.owner_name)}</a> : l.owner_wp_user ? `WordPress user #${l.owner_wp_user}` : "Unclaimed"}</dd>
        <dt>Featured until</dt><dd>{String(l.featured_until || "—")}</dd>
        <dt>Service areas</dt><dd>{String(l.service_areas || "—")}</dd>
        <dt>Licences</dt><dd>{String(l.licenses || "—")}</dd>
        <dt>Description</dt><dd>{plain(String(l.blurb || l.content_html || ""), 400) || "—"}</dd>
        <dt>Source</dt><dd>Imported from WordPress · last modified {l.modified_at ? day(String(l.modified_at)) : "—"}</dd>
      </dl>
      <hr className="sep" />
      <form action={setListingStatus}><H />
        <div className="field"><label htmlFor="lreason">Reason (needed to unpublish)</label><input id="lreason" name="reason" /></div>
        <div className="row-actions">
          {l.status !== "publish" && <button className="btn-a" name="status" value="publish">Publish</button>}
          {l.status !== "draft" && <button className="btn-a ghost" name="status" value="draft">Set to draft</button>}
          {l.status !== "trash" && <button className="btn-a ghost" name="status" value="trash">Move to trash</button>}
        </div>
      </form>
      <form action={setVerified} style={{ marginTop: 12 }}><H /><input type="hidden" name="verified" value={l.verified_at ? "0" : "1"} />
        <div className="field"><label htmlFor="vreason">{l.verified_at ? "Why remove verification" : "Evidence used to verify"}</label><input id="vreason" name="reason" required /></div>
        <button className="btn-a ghost">{l.verified_at ? "Remove verification" : "Mark verified"}</button>
        <p className="muted small">Doesn&apos;t change the paid tier or featured dates.</p>
      </form>
      <h3 style={{ marginTop: 14 }}>Activity</h3>
      <RecordTimeline type="listing" id={id} />
    </aside>
  );
}
