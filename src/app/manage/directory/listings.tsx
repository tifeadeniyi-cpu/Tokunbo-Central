import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { ago, day, when, plain, maskEmail, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { RecordMessages } from "@/components/admin/Messages";
import {
  DIR_LABEL, TAB_OF, PUB_SQL, OWN_SQL, VER_SQL, PLAN_SQL, PUB_LABEL, OWN_LABEL, VER_LABEL, PLAN_LABEL, PUBLICATION, DETAIL_FIELDS, COMMUNITY_TERMS,
  directoryCatalog, extractContacts, freshness, type Dir, type Publication,
} from "@/lib/admin/directory";
import {
  saveListing, setPublication, requestUpdate, listingNote, confirmContact, addVerification, decideVerification, transferOwnership, setDispute,
  adjustEntitlement, moderateReview, checkLinks, saveView, logCorrection,
} from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/directory/";
const PER = 25;
const SORTS: Record<string, string> = { updated: "Recently updated", name: "Name A–Z", verified: "Recently verified", oldest: "Least recently updated" };
const Pill = ({ v }: { v: [string, string] }) => <span className={`pill ${v[1]}`}>{v[0]}</span>;

export async function Listings({ dir, sp, staff }: { dir: Dir; sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const fr = await freshness();
  const f = {
    pub: PUBLICATION.includes(sp.pub as Publication) ? sp.pub! : "", own: OWN_LABEL[sp.own ?? ""] ? sp.own! : "", ver: VER_LABEL[sp.ver ?? ""] ? sp.ver! : "",
    plan: PLAN_LABEL[sp.plan ?? ""] && dir === "business" ? sp.plan! : "", country: (sp.country ?? "").slice(0, 80), city: (sp.city ?? "").slice(0, 80), cat: (sp.cat ?? "").slice(0, 120),
    updated: ["30", "90", "365"].includes(sp.updated ?? "") ? Number(sp.updated) : 0, stale: sp.stale === "1", need: sp.need === "1", link: sp.link === "broken",
  };
  const sort = SORTS[sp.sort ?? ""] ? sp.sort! : "updated";
  const rows = (await sql`select * from (
      select l.wp_id, l.name, l.category, l.city, l.state, l.country, l.modified_at, l.featured_until, l.path, coalesce(a.details, '{}') details, u.name owner_name,
        ${PUB_SQL} pub, ${OWN_SQL} own, ${VER_SQL} ver, ${PLAN_SQL} plan, coalesce(a.link_status, '') link, coalesce(a.contact_confirmed_at, l.modified_at, l.published_at) fresh_at,
        (select max(v.reviewed_at) from listing_verifications v where v.listing_wp_id = l.wp_id and v.status = 'verified') verified_at,
        (select round(avg(r.rating)::numeric, 1)::float from listing_reviews r where r.listing_wp_id = l.wp_id and r.status = 'approved') rating,
        l.keywords
      from listings l left join listing_admin a on a.wp_id = l.wp_id left join "user" u on u."wpUserId" = l.owner_wp_user
      where l.directory = ${dir}::directory_kind) x
    where (${q} = '' or x.name ilike ${like} or x.city ilike ${like} or x.state ilike ${like} or x.country ilike ${like} or x.keywords ilike ${like} or x.category ilike ${like} or coalesce(x.owner_name, '') ilike ${like})
      and (${f.pub} = '' or x.pub = ${f.pub}) and (${f.own} = '' or x.own = ${f.own}) and (${f.ver} = '' or x.ver = ${f.ver}) and (${f.plan} = '' or x.plan = ${f.plan})
      and (${f.country} = '' or x.country = ${f.country}) and (${f.city} = '' or x.city ilike ${f.city} or x.state ilike ${f.city}) and (${f.cat} = '' or x.category = ${f.cat})
      and (${f.updated} = 0 or x.modified_at > now() - make_interval(days => ${f.updated}))
      and (not ${f.stale} or (x.pub = 'published' and x.fresh_at < now() - make_interval(days => ${fr.contact_days})))
      and (not ${f.need} or x.pub = 'changes_requested' or x.ver = 'reverify' or x.link = 'broken')
      and (not ${f.link} or x.link in ('broken','error'))
    order by ${sort === "name" ? sql`lower(x.name)` : sort === "verified" ? sql`x.verified_at desc nulls last` : sort === "oldest" ? sql`x.modified_at asc nulls first` : sql`x.modified_at desc nulls last`}, x.wp_id
    limit ${PER + 1} offset ${(page - 1) * PER}`) as { wp_id: number; name: string; category: string; city: string; state: string; country: string; modified_at: string | null; featured_until: string; path: string; details: Record<string, string>; owner_name: string | null; pub: Publication; own: string; ver: string; plan: string; link: string; rating: number | null }[];
  const [countries, cats] = await Promise.all([
    sql`select country, count(*)::int n from listings where directory = ${dir}::directory_kind and country <> '' group by country order by n desc limit 60` as unknown as Promise<{ country: string; n: number }[]>,
    sql`select category, count(*)::int n from listings where directory = ${dir}::directory_kind and category <> '' group by category order by n desc limit 80` as unknown as Promise<{ category: string; n: number }[]>,
  ]);
  const shown = rows.slice(0, PER);
  const filtered = Object.values(f).some(Boolean) || q;
  const query = link("", sp, { open: undefined, page: undefined, ok: undefined, err: undefined, edit: undefined, new: undefined, expand: undefined });

  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value={TAB_OF[dir]} />
        <input type="search" name="q" defaultValue={q} placeholder="Search name, owner, location or keyword" aria-label="Search listings" />
        <select name="pub" defaultValue={f.pub} aria-label="Publication status"><option value="">Any publication</option>{PUBLICATION.map((p) => <option key={p} value={p}>{PUB_LABEL[p][0]}</option>)}</select>
        <select name="country" defaultValue={f.country} aria-label="Country"><option value="">All countries</option>{countries.map((c) => <option key={c.country} value={c.country}>{c.country} ({c.n})</option>)}</select>
        <select name="ver" defaultValue={f.ver} aria-label="Verification"><option value="">Any verification</option>{Object.entries(VER_LABEL).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, { tab: TAB_OF[dir] })}>Clear</a>}
        <details className="more" open={Boolean(f.city || f.cat || f.own || f.plan || f.updated || sp.sort)}><summary>More filters</summary><div>
          <input name="city" defaultValue={f.city} placeholder="City or region" aria-label="City or region" />
          <select name="cat" defaultValue={f.cat} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c.category} value={c.category}>{c.category} ({c.n})</option>)}</select>
          <select name="own" defaultValue={f.own} aria-label="Ownership"><option value="">Any ownership</option>{Object.entries(OWN_LABEL).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
          {dir === "business" && <select name="plan" defaultValue={f.plan} aria-label="Plan"><option value="">Any plan</option>{Object.entries(PLAN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
          <select name="updated" defaultValue={f.updated || ""} aria-label="Last updated"><option value="">Updated any time</option><option value="30">Updated in 30 days</option><option value="90">In 90 days</option><option value="365">In a year</option></select>
          <select name="sort" defaultValue={sort} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div></details>
      </form>
      {(f.stale || f.need || f.link) && <p className="small muted">Showing: {f.stale ? `published listings not confirmed in ${fr.contact_days} days` : f.need ? "changes requested, reverification due or broken website" : "broken or unreachable websites"}. <a href={link(BASE, { tab: TAB_OF[dir] })}>Show all</a></p>}
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No listings match these filters." : `No ${DIR_LABEL[dir].toLowerCase()} listings yet.`}</b>{filtered ? "Try clearing a filter." : "Add one, or import a file."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Listing</th><th className="wide-only">Location</th><th>Ownership</th><th>Verification</th><th>{dir === "business" ? "Plan" : "Community info"}</th><th>Publication</th><th className="wide-only">Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{shown.map((l) => (
            <tr key={l.wp_id} className={sp.open === String(l.wp_id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(l.wp_id), ltab: undefined, edit: undefined, new: undefined })} dangerouslySetInnerHTML={{ __html: l.name }} /><span className="sub">{l.category || "No category"}<span className="split-only"> · {[l.city, l.country].filter(Boolean).join(", ") || (l.details.online ? "Online" : "No location")}</span>{l.rating ? ` · ★ ${l.rating}` : ""}</span></td>
              <td className="small wide-only">{[l.city, l.country].filter(Boolean).join(", ") || (l.details.online ? "Online" : "—")}</td>
              <td><Pill v={OWN_LABEL[l.own]!} />{l.owner_name && <span className="sub">{l.owner_name}</span>}</td>
              <td><Pill v={VER_LABEL[l.ver]!} /></td>
              <td className="small">{dir === "business" ? <>{PLAN_LABEL[l.plan]}{l.featured_until && l.featured_until > new Date().toISOString() && <span className="sub">Featured to {day(l.featured_until)}</span>}</> : (dir === "church" ? l.details.denomination || l.details.service_times : l.details.affiliation || l.details.prayer) || <span className="muted">Not added</span>}</td>
              <td><Pill v={PUB_LABEL[l.pub]} />{l.link === "broken" && <span className="sub t-warn">Website broken</span>}</td>
              <td className="small wide-only">{l.modified_at ? ago(l.modified_at) : "—"}</td>
              <td><details className="menu"><summary className="btn-a ghost sm" aria-label={`Actions for ${plain(l.name, 60)}`}><Icon name="dots" size={16} /></summary>
                <div className="menu-pop right">
                  <a href={link(BASE, sp, { edit: String(l.wp_id), open: undefined, new: undefined })}><Icon name="pencil" size={16} /> Edit listing</a>
                  {l.pub === "published" && !l.path.startsWith("/?") && <a href={l.path} target="_blank" rel="noopener"><Icon name="external" size={16} /> View public page</a>}
                  <a href={link(BASE, sp, { open: String(l.wp_id), ltab: "ownership" })}><Icon name="users" size={16} /> Review ownership</a>
                  <a href={link(BASE, sp, { open: String(l.wp_id), ltab: "ownership" })}><Icon name="shield" size={16} /> Manage verification</a>
                  {dir === "business" && <a href={link(BASE, sp, { open: String(l.wp_id), ltab: "ownership" })}><Icon name="card" size={16} /> Review entitlement</a>}
                  <a href={link(BASE, sp, { open: String(l.wp_id), ltab: "activity" })}><Icon name="history" size={16} /> Activity</a>
                  {can(staff, "directory.merge") && <a href={link(BASE, {}, { tab: "duplicates", a: String(l.wp_id) })}><Icon name="layers" size={16} /> Merge duplicate</a>}
                </div></details></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {rows.length > PER && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
      </div>
      {filtered && (
        <form action={saveView} className="filters" style={{ marginTop: 8 }}><input type="hidden" name="query" value={query} /><input type="hidden" name="return" value={link(BASE, sp)} />
          <input name="name" placeholder="Name this view" aria-label="Saved view name" maxLength={60} style={{ maxWidth: 200 }} /><button className="btn-a ghost sm">Save view</button></form>
      )}
    </>
  );
}

type L = Record<string, unknown> & { wp_id: number; directory: Dir; name: string; path: string; status: string; owner_wp_user: number | null; details: Record<string, string> | null };

export async function ListingPanel({ id, sp, staff, expanded }: { id: string; sp: SP; staff: Staff; expanded: boolean }) {
  const close = link(BASE, sp, { open: undefined, ltab: undefined, expand: undefined });
  const [l] = (await sql`select l.*, a.details, a.publication_reason, a.disputed, a.dispute_note, a.source, a.import_batch, a.image_label, a.photo_source, a.photo_rights, a.curated, a.contact_confirmed_at,
      a.link_status, a.link_note, a.link_checked_at, a.merged_into, coalesce(a.version, 0) version, ${PUB_SQL} pub, ${OWN_SQL} own, ${VER_SQL} ver, ${PLAN_SQL} plan,
      u.id owner_id, u.name owner_name, u.email owner_email, m.source_url logo
    from listings l left join listing_admin a on a.wp_id = l.wp_id left join "user" u on u."wpUserId" = l.owner_wp_user left join media m on m.wp_id = l.featured_media_wp where l.wp_id = ${id}`) as L[];
  if (!l) return <aside className="panel drawer"><div className="empty"><b>Listing not found.</b><a href={close}>Close</a></div></aside>;
  const ltab = ["ownership", "reviews", "activity"].includes(sp.ltab ?? "") ? sp.ltab! : "overview";
  const here = link(BASE, sp, {});
  const H = () => <><input type="hidden" name="listing" value={id} /><input type="hidden" name="return" value={here} /></>;
  const d = (l.details ?? {}) as Record<string, string>;
  const found = extractContacts(String(l.content_html ?? ""));
  const pii = can(staff, "members.pii");
  const pub = l.pub as Publication;

  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label="Listing details">
      <div className="drawer-h">
        {l.logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={String(l.logo)} alt="" className="thumb" style={{ width: 52, height: 52 }} /> : <span className="thumb" style={{ width: 52, height: 52 }}><Icon name="book" /></span>}
        <div style={{ minWidth: 0 }}>
          <div className="muted small">#{id} · {DIR_LABEL[l.directory]} listing · {String(l.category || "No category")}</div>
          <h2 dangerouslySetInnerHTML={{ __html: l.name }} />
          <div className="muted small">{[l.city, l.state, l.country].filter(Boolean).join(", ") || (d.online ? "Online only" : "No location")}</div>
          <div className="states"><Pill v={PUB_LABEL[pub]} /><Pill v={OWN_LABEL[String(l.own)]!} /><Pill v={VER_LABEL[String(l.ver)]!} />{l.directory === "business" && <span className="pill muted">{PLAN_LABEL[String(l.plan)]} plan</span>}</div>
        </div>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Back to list" : "Expand"} title={expanded ? "Back to list" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <div className="row-actions" style={{ marginTop: 0 }}>
        <a className="btn-a sm" href={link(BASE, sp, { edit: id, open: undefined })}><Icon name="pencil" size={14} /> Edit listing</a>
        {pub === "published" && !l.path.startsWith("/?") && <a className="btn-a ghost sm" href={l.path} target="_blank" rel="noopener">View public page <Icon name="external" size={12} /></a>}
        <a className="btn-a ghost sm" href={link(BASE, sp, { ltab: "ownership" })}>Review ownership</a>
      </div>
      {l.merged_into ? <p className="banner info small">Merged into <a href={link(BASE, sp, { open: String(l.merged_into) })}>#{String(l.merged_into)}</a>. This copy is archived and its address redirects.</p> : null}
      <nav className="tabs" aria-label="Listing sections">
        {[["overview", "Overview"], ["ownership", "Ownership"], ["reviews", "Reviews"], ["activity", "Activity"]].map(([k, t]) => <a key={k} href={link(BASE, sp, { ltab: k === "overview" ? undefined : k })} aria-current={ltab === k ? "page" : undefined}>{t}</a>)}
      </nav>
      {ltab === "overview" && <Overview l={l} d={d} found={found} pii={pii} H={H} staff={staff} pub={pub} />}
      {ltab === "ownership" && <Ownership l={l} staff={staff} H={H} />}
      {ltab === "reviews" && <ListingReviews id={id} staff={staff} here={here} />}
      {ltab === "activity" && (
        <>
          <form action={listingNote}><H />
            <div className="field note-mode"><label htmlFor="lnote">Internal note <span className="muted">(staff only, never public or sent to the owner)</span></label><textarea id="lnote" name="note" required minLength={2} maxLength={5000} style={{ minHeight: 60 }} /></div>
            <button className="btn-a ghost sm">Add note</button></form>
          <h3 style={{ marginTop: 12 }}>Messages to the owner</h3>
          <RecordMessages type="listing" id={id} />
          <h3 style={{ marginTop: 12 }}>History</h3>
          <RecordTimeline type="listing" id={id} extra={[...(l.published_at ? [{ at: String(l.published_at), text: `Listed (${String(l.source ?? "wordpress") === "wordpress" ? "WordPress" : String(l.source)})` }] : [])]} />
        </>
      )}
    </aside>
  );
}

function Overview({ l, d, found, pii, H, staff, pub }: { l: L; d: Record<string, string>; found: ReturnType<typeof extractContacts>; pii: boolean; H: () => React.ReactElement; staff: Staff; pub: Publication }) {
  const imgs = [...String(l.content_html ?? "").matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]!).slice(0, 6);
  const website = d.website || found.website;
  const email = d.email || found.emails[0] || "";
  const fields = [...DETAIL_FIELDS[l.directory]].filter((f) => d[f.key]);
  return (
    <>
      <h3>Description</h3>
      <p>{String(l.blurb || "") || plain(String(l.content_html ?? ""), 400) || <span className="muted">No description.</span>}</p>
      {imgs.length > 0 && <div className="mgrid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>{imgs.map((s) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={s} src={s} alt="" loading="lazy" style={{ width: "100%", borderRadius: 8 }} />)}</div>}
      <p className="small muted">Images: {l.image_label === "owner" ? "provided by the owner" : l.image_label === "illustrative" ? "illustrative (not the actual place) — labelled on the site" : "source not recorded"}{l.photo_source ? ` · Source: ${String(l.photo_source)}` : ""}{l.photo_rights ? ` · Rights: ${String(l.photo_rights)}` : ""}</p>
      <dl className="kv">
        <dt>Owner</dt><dd>{l.owner_id ? <a href={`/manage/members/?open=${l.owner_id}`}>{String(l.owner_name)}</a> : l.owner_wp_user ? `WordPress user #${l.owner_wp_user} (account not copied)` : "Unclaimed"}{l.owner_email ? <span className="muted"> · {pii ? String(l.owner_email) : maskEmail(String(l.owner_email))}</span> : null}</dd>
        <dt>Website</dt><dd>{website ? <a href={website} target="_blank" rel="noopener nofollow">{website}</a> : "—"}{l.link_status ? <span className={`pill ${l.link_status === "ok" ? "ok" : "warn"}`} style={{ marginLeft: 6 }}>{String(l.link_status)}</span> : null}{l.link_note ? <span className="sub">{String(l.link_note)} · {ago(String(l.link_checked_at))}</span> : null}</dd>
        <dt>Public email</dt><dd>{email || "—"}</dd>
        <dt>Phone</dt><dd>{String(l.phone || "—")}</dd>
        <dt>Location</dt><dd>{d.address ? `${d.address} · ` : ""}{[l.city, l.state, l.country].filter(Boolean).join(", ")}{l.lat != null ? <span className="muted"> · {Number(l.lat).toFixed(4)}, {Number(l.lon).toFixed(4)}</span> : null}</dd>
        {fields.map((f) => <><dt key={`t${f.key}`}>{f.label}</dt><dd key={`d${f.key}`} style={{ whiteSpace: "pre-line" }}>{d[f.key]}</dd></>)}
        {(d.socials || found.social.length > 0) && <><dt>Social</dt><dd>{(d.socials ? d.socials.split(/\n+/) : found.social).map((s) => <div key={s}><a href={s} target="_blank" rel="noopener nofollow">{s}</a></div>)}</dd></>}
        <dt>Public page</dt><dd>{pub === "published" ? <a href={l.path} target="_blank" rel="noopener">{l.path}</a> : <span className="muted">{l.path} (not public while {PUB_LABEL[pub][0].toLowerCase()})</span>}</dd>
        <dt>Last updated</dt><dd>{l.modified_at ? when(String(l.modified_at)) : "—"} · contact confirmed {l.contact_confirmed_at ? day(String(l.contact_confirmed_at)) : "never"}</dd>
        <dt>Source</dt><dd>{String(l.source ?? "wordpress") === "import" ? `Import batch ${String(l.import_batch)}` : String(l.source ?? "WordPress")}{(l.curated as string[] | null)?.length ? <span className="muted"> · protected fields: {(l.curated as string[]).join(", ")}</span> : null}</dd>
        {l.publication_reason ? <><dt>Status reason</dt><dd>{String(l.publication_reason)}</dd></> : null}
      </dl>
      <h3>Publication</h3>
      <form action={setPublication} data-warn><H />
        <div className="field"><label htmlFor="preason">Reason <span className="muted">(needed to request changes, suspend or archive)</span></label><input id="preason" name="reason" maxLength={600} /></div>
        <div className="row-actions" style={{ flexWrap: "wrap" }}>
          {pub !== "published" && can(staff, "directory.publish") && <button className="btn-a sm" name="to" value="published" data-confirm="Publish this listing on the site?">Publish</button>}
          {["draft", "changes_requested"].includes(pub) && <button className="btn-a ghost sm" name="to" value="in_review">Send for review</button>}
          {["in_review", "published"].includes(pub) && <button className="btn-a ghost sm" name="to" value="changes_requested">Request changes</button>}
          {pub !== "suspended" && pub !== "archived" && can(staff, "directory.archive") && <button className="btn-a ghost sm" name="to" value="suspended" data-confirm="Suspend this listing? It's hidden until restored.">Suspend</button>}
          {pub !== "archived" && can(staff, "directory.archive") && <button className="btn-a ghost sm" name="to" value="archived" data-confirm="Archive this listing? It's hidden, not deleted.">Archive</button>}
          {["suspended", "archived"].includes(pub) && can(staff, "directory.archive") && <button className="btn-a ghost sm" name="to" value="in_review">Restore to review</button>}
        </div>
        <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify" /> Tell the owner (changes requested or suspended)</label>
      </form>
      <h3 style={{ marginTop: 12 }}>Upkeep</h3>
      <div className="grid g2" style={{ gap: 10 }}>
        <form action={confirmContact}><H /><div className="filters" style={{ margin: 0 }}><input name="how" placeholder="How confirmed (call, email…)" aria-label="How contact details were confirmed" /><button className="btn-a ghost sm">Contact confirmed</button></div></form>
        <form action={checkLinks}><H /><button className="btn-a ghost sm"><Icon name="link" size={14} /> Check website now</button></form>
      </div>
      <form action={requestUpdate} style={{ marginTop: 10 }}><H />
        <div className="field"><label htmlFor="rupd">Request an update from the owner</label><textarea id="rupd" name="message" minLength={10} maxLength={2000} style={{ minHeight: 60 }} placeholder="What should they change? This is sent to the owner." /></div>
        <button className="btn-a ghost sm" disabled={!l.owner_wp_user}>Send request</button>{!l.owner_wp_user && <span className="small muted"> No owner to ask.</span>}
      </form>
      {can(staff, "directory.corrections") && (
        <details style={{ marginTop: 10 }}><summary className="small">Log a correction someone reported</summary>
          <form action={logCorrection} style={{ marginTop: 8 }}><H />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="ck">What&apos;s wrong</label><select id="ck" name="kind"><option value="contact">Incorrect contact details</option><option value="address">Changed address</option><option value="closed">Closed</option><option value="category">Wrong category</option><option value="hours">Incorrect hours</option><option value="duplicate">Duplicate listing</option><option value="photo">Inappropriate photo</option><option value="other">Other</option></select></div>
              <div className="field"><label htmlFor="cf">Field</label><select id="cf" name="field"><option value="">—</option><option value="name">Name</option><option value="category">Category</option><option value="phone">Phone</option><option value="city">City</option><option value="state">State</option><option value="country">Country</option><option value="blurb">Description</option><option value="details.website">Website</option><option value="details.email">Email</option><option value="details.address">Address</option><option value="details.hours">Hours</option></select></div>
            </div>
            <div className="field"><label htmlFor="cp">Proposed correction</label><input id="cp" name="proposed" maxLength={2000} /></div>
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="cs">Source</label><input id="cs" name="source" maxLength={300} placeholder="Phone call, email, owner…" /></div>
              <div className="field"><label htmlFor="ce">Reporter email <span className="muted">(private)</span></label><input id="ce" name="submitter_email" type="email" maxLength={200} /></div>
            </div>
            <button className="btn-a ghost sm">Log correction</button>
          </form></details>
      )}
    </>
  );
}

async function Ownership({ l, staff, H }: { l: L; staff: Staff; H: () => React.ReactElement }) {
  const id = String(l.wp_id);
  const [claims, vers, ents, catalog, pays] = await Promise.all([
    sql`select c.id, c.status, c.kind, c.received_at, c.decided_at, c.decision_reason, u.name, u.id uid from listing_claims c left join "user" u on u.id = c.user_id where c.listing_wp_id = ${id} order by c.received_at desc` as unknown as Promise<{ id: number; status: string; kind: string; received_at: string; decided_at: string | null; decision_reason: string; name: string | null; uid: string | null }[]>,
    sql`select v.*, r.name reviewer from listing_verifications v left join "user" r on r.id = v.reviewer_id where v.listing_wp_id = ${id} order by v.created_at desc` as unknown as Promise<{ id: number; kind: string; status: string; method: string; evidence: string; reviewed_at: string | null; reverify_by: string | null; end_reason: string; reviewer: string | null; created_at: string }[]>,
    sql`select e.*, u.name by_name from listing_entitlements e left join "user" u on u.id = e.created_by where e.listing_wp_id = ${id} order by e.starts_at desc` as unknown as Promise<{ id: number; plan: string; starts_at: string; ends_at: string | null; source: string; reason: string; order_ref: string; by_name: string | null }[]>,
    l.directory === "business" ? directoryCatalog() : Promise.resolve([]),
    can(staff, "finance.view") ? (sql`select p.product_type, p.amount_minor, p.currency, p.paid_at, p.refund_state from payments p where p.order_ref = ${id} or p.order_ref in (select wp_id::text from listing_claims where listing_wp_id = ${id} and wp_id is not null) order by p.created_at desc` as unknown as Promise<{ product_type: string; amount_minor: number; currency: string; paid_at: string | null; refund_state: string }[]>) : Promise.resolve(null),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <h3>Ownership</h3>
      <dl className="kv"><dt>Current owner</dt><dd>{l.owner_id ? <a href={`/manage/members/?open=${l.owner_id}`}>{String(l.owner_name)}</a> : l.owner_wp_user ? `WordPress user #${l.owner_wp_user}` : "Unclaimed"}</dd>
        <dt>State</dt><dd><Pill v={OWN_LABEL[String(l.own)]!} />{l.disputed ? <span className="sub">{String(l.dispute_note)}</span> : null}</dd></dl>
      <p className="small muted">Payment never sets ownership. Ownership changes only through an approved claim or a transfer below.</p>
      {claims.length > 0 ? (
        <ul className="list">{claims.map((c) => <li key={c.id}><span className="grow"><a href={`/manage/directory/?tab=claims&open=${c.id}`}><b>{c.name ?? "Unknown member"}</b></a><span>{c.kind} claim · {day(c.received_at)}{c.decision_reason ? ` · ${c.decision_reason}` : ""}</span></span><span className={`pill ${c.status === "approved" ? "ok" : c.status === "rejected" ? "muted" : "warn"}`}>{c.status.replace("_", " ")}</span></li>)}</ul>
      ) : <p className="muted small">No claims on this listing.</p>}
      {can(staff, "directory.claims") && (
        <form action={setDispute} style={{ marginTop: 8 }}><H /><input type="hidden" name="on" value={l.disputed ? "0" : "1"} />
          <div className="filters" style={{ margin: 0 }}><input name="note" placeholder={l.disputed ? "How was it resolved?" : "Describe the dispute"} aria-label="Dispute note" style={{ flex: 1 }} />
            <button className="btn-a ghost sm" data-confirm={l.disputed ? undefined : "Mark this listing's ownership as disputed?"}>{l.disputed ? "Close dispute" : "Escalate ownership dispute"}</button></div></form>
      )}
      {can(staff, "directory.transfer") && (
        <details style={{ marginTop: 10 }}><summary className="small"><b>Transfer ownership</b></summary>
          <form action={transferOwnership} style={{ marginTop: 8 }} data-warn><H /><input type="hidden" name="expected_owner" value={l.owner_wp_user ?? ""} />
            <div className="field"><label htmlFor="tto">New owner&apos;s email or username <span className="muted">(or “none” to release)</span></label><input id="tto" name="to" required maxLength={200} /></div>
            <div className="field"><label htmlFor="treason">Reason and evidence</label><textarea id="treason" name="reason" required minLength={10} maxLength={1000} style={{ minHeight: 60 }} /></div>
            <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify" defaultChecked /> Tell the new owner</label>
            <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="confirm" required /> I&apos;ve checked the evidence. The current owner loses access and ownership verification resets.</label>
            <button className="btn-a wine sm">Transfer</button>
          </form></details>
      )}

      <h3 style={{ marginTop: 14 }}>Verification</h3>
      <p className="small muted">“Verified” means ownership was checked. It is not a licence check, a quality endorsement or a safety guarantee; licence and contact checks are listed separately.</p>
      {vers.length ? <ul className="list">{vers.map((v) => (
        <li key={v.id} style={{ display: "block" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><b>{v.kind === "ownership" ? "Ownership verified" : v.kind === "license" ? "Professional licence checked" : "Contact details confirmed"}</b><span className={`pill ${v.status === "verified" ? "ok" : v.status === "pending" ? "warn" : "muted"}`}>{v.status}</span>{v.reverify_by && v.status === "verified" && <span className="small muted" style={{ marginLeft: "auto" }}>Reverify by {day(v.reverify_by)}</span>}</div>
          <div className="small muted">{v.method}{v.evidence ? ` · ${v.evidence}` : ""}{v.reviewer ? ` · ${v.reviewer}` : ""}{v.reviewed_at ? ` · ${day(v.reviewed_at)}` : ""}{v.end_reason ? ` · ${v.end_reason}` : ""}</div>
          {can(staff, "directory.verify") && ["pending", "verified"].includes(v.status) && (
            <form action={decideVerification} className="filters" style={{ marginTop: 6 }}><input type="hidden" name="verification" value={v.id} /><input type="hidden" name="return" value={link(BASE, { tab: TAB_OF[l.directory], open: String(l.wp_id), ltab: "ownership" })} />
              <input name="reason" placeholder={v.status === "pending" ? "Note (needed to reject)" : "Reason for removal"} aria-label="Reason" style={{ flex: 1 }} />
              {v.status === "pending" ? <><button className="btn-a sm" name="op" value="verified">Verify</button><button className="btn-a ghost sm" name="op" value="rejected">Reject</button></>
                : <><button className="btn-a ghost sm" name="op" value="expired">Mark expired</button><button className="btn-a ghost sm" name="op" value="removed" data-confirm="Remove this verification?">Remove</button></>}
            </form>
          )}
        </li>
      ))}</ul> : <p className="muted small">No verification records.</p>}
      {can(staff, "directory.verify") && (
        <details style={{ marginTop: 8 }}><summary className="small"><b>Add a verification</b></summary>
          <form action={addVerification} style={{ marginTop: 8 }}><H />
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="vk">Type</label><select id="vk" name="kind"><option value="ownership">Ownership</option><option value="license">Professional licence</option><option value="contact">Contact details</option></select></div>
              <div className="field"><label htmlFor="vo">Outcome</label><select id="vo" name="outcome"><option value="pending">Start (pending)</option><option value="verified">Verified now</option></select></div>
            </div>
            <div className="field"><label htmlFor="vm">Method</label><input id="vm" name="method" maxLength={300} placeholder="e.g. Business registry search, call to listed number" /></div>
            <div className="field"><label htmlFor="ve">Evidence checked</label><input id="ve" name="evidence" maxLength={1000} placeholder="Registry number, licence id, document seen" /></div>
            <div className="field"><label htmlFor="vr">Reverify by <span className="muted">(defaults to the freshness rule)</span></label><input id="vr" type="date" name="reverify_by" /></div>
            <button className="btn-a ghost sm">Save verification</button>
          </form></details>
      )}

      {l.directory === "business" ? (
        <>
          <h3 style={{ marginTop: 14 }}>Plan and featured placement</h3>
          <dl className="kv">
            <dt>Current plan</dt><dd>{PLAN_LABEL[String(l.plan)]}{l.plan !== "basic" ? " · paid features on" : ""}</dd>
            <dt>Featured</dt><dd>{l.featured_until && String(l.featured_until) > new Date().toISOString() ? `Until ${day(String(l.featured_until))}` : "Not featured"}</dd>
          </dl>
          <p className="small muted">Plan and verification are separate: a paid plan never verifies a listing, and verification never adds paid features. Featured placements are sold through Campaigns.</p>
          {pays && pays.length > 0 && <><h4>Related payments</h4><ul className="list">{pays.map((p, i) => <li key={i}><span className="grow"><b>{p.product_type.replace("_", " ")}</b><span>{p.paid_at ? `Paid ${day(p.paid_at)}` : "Not paid"}{p.refund_state !== "none" ? ` · refund ${p.refund_state}` : ""}</span></span><b>{money(p.amount_minor, p.currency)}</b></li>)}</ul></>}
          {ents.length > 0 && <><h4>Plan history</h4><ul className="timeline">{ents.map((e) => <li key={e.id}>{PLAN_LABEL[e.plan] ?? "Featured"} from {day(e.starts_at)}{e.ends_at ? ` to ${day(e.ends_at)}` : ""} · {e.source === "admin" ? `staff adjustment by ${e.by_name ?? "staff"}: ${e.reason}` : e.source}{e.order_ref ? ` · order ${e.order_ref}` : ""}</li>)}</ul></>}
          <h4>Catalog</h4>
          <ul className="small">{catalog.map((c) => <li key={c.key}>{c.label}: <b>${c.price}</b> · {c.terms}{c.fromSettings ? "" : " (WordPress default)"}</li>)}</ul>
          {can(staff, "directory.entitlements") ? (
            <details style={{ marginTop: 8 }}><summary className="small"><b>Adjust entitlement</b></summary>
              <form action={adjustEntitlement} style={{ marginTop: 8 }}><H />
                <div className="grid g2" style={{ gap: 10 }}>
                  <div className="field"><label htmlFor="ep">Plan</label><select id="ep" name="plan"><option value="basic">Basic</option><option value="enhanced">Enhanced</option><option value="premium">Premium</option><option value="featured">Featured placement</option></select></div>
                  <div className="field"><label htmlFor="es">Effective date</label><input id="es" type="date" name="starts" defaultValue={today} required /></div>
                </div>
                <div className="field"><label htmlFor="ee">End date <span className="muted">(required for featured)</span></label><input id="ee" type="date" name="ends" /></div>
                <div className="field"><label htmlFor="er">Reason</label><input id="er" name="reason" required minLength={5} maxLength={600} placeholder="e.g. Goodwill credit for outage, case #123" /></div>
                <button className="btn-a ghost sm" data-confirm="Record this entitlement change? It does not record a payment.">Record adjustment</button>
                <p className="small muted">Doesn&apos;t mark anything paid and doesn&apos;t change ownership or verification.</p>
              </form></details>
          ) : <p className="small muted">Entitlement adjustments need the entitlements permission (finance or owner).</p>}
        </>
      ) : (
        <><h3 style={{ marginTop: 14 }}>Plans</h3><p className="small">{COMMUNITY_TERMS}</p></>
      )}
    </>
  );
}

async function ListingReviews({ id, staff, here }: { id: string; staff: Staff; here: string }) {
  const rows = (await sql`select r.id, r.rating, r.body, r.status, r.created_at, u.name, u.id uid from listing_reviews r left join "user" u on u.id = r.user_id where r.listing_wp_id = ${id} order by r.created_at desc limit 50`) as { id: number; rating: number; body: string; status: string; created_at: string; name: string | null; uid: string | null }[];
  const pub = rows.filter((r) => r.status === "approved");
  const avg = pub.length ? Math.round((pub.reduce((a, r) => a + r.rating, 0) / pub.length) * 10) / 10 : null;
  return (
    <>
      <p><b>Public rating: {avg ?? "—"}</b> <span className="muted">from {pub.length} published review{pub.length === 1 ? "" : "s"} (recalculated whenever a review is shown or hidden)</span></p>
      {!rows.length ? <p className="muted small">No reviews.</p> : <ul className="convo">{rows.map((r) => (
        <li key={r.id}><div className="meta"><b>{r.uid ? <a href={`/manage/members/?open=${r.uid}`}>{r.name}</a> : "Member"}</b> · {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} · {day(r.created_at)} <span className={`pill ${r.status === "approved" ? "ok" : r.status === "pending" ? "warn" : "muted"}`}>{r.status === "approved" ? "Published" : r.status === "pending" ? "Held" : "Hidden"}</span></div>
          {r.body || <span className="muted">(rating only)</span>}
          {can(staff, "directory.reviews") && <form action={moderateReview} className="filters" style={{ marginTop: 6 }}><input type="hidden" name="review" value={r.id} /><input type="hidden" name="return" value={here} />
            <input name="reason" placeholder="Reason (needed to hold or hide)" aria-label="Reason" style={{ flex: 1 }} />
            {r.status !== "approved" && <button className="btn-a sm" name="op" value={r.status === "rejected" ? "restore" : "approve"}>{r.status === "rejected" ? "Restore" : "Approve"}</button>}
            {r.status === "approved" && <button className="btn-a ghost sm" name="op" value="hold">Hold</button>}
            {r.status !== "rejected" && <button className="btn-a ghost sm" name="op" value="hide">Hide</button>}
          </form>}
        </li>
      ))}</ul>}
      <p className="small muted">Owner responses to reviews aren&apos;t supported on the site yet. Negative reviews stay up unless they break the rules; the listing&apos;s plan never affects moderation.</p>
    </>
  );
}

export async function ListingForm({ sp, staff, expanded }: { sp: SP; staff: Staff; expanded: boolean }) {
  const editId = sp.edit && /^\d{1,12}$/.test(sp.edit) ? sp.edit : null;
  const [l] = editId ? (await sql`select l.*, a.details, a.image_label, a.photo_source, a.photo_rights, coalesce(a.version, 0) version from listings l left join listing_admin a on a.wp_id = l.wp_id where l.wp_id = ${editId}`) as L[] : [null];
  const dir = (l?.directory ?? (["business", "church", "mosque"].includes(sp.dir ?? "") ? sp.dir : "business")) as Dir;
  const d = (l?.details ?? {}) as Record<string, string>;
  const close = link(BASE, sp, { edit: undefined, new: undefined, dir: undefined, expand: undefined });
  const cats = (await sql`select category from listings where directory = ${dir}::directory_kind and category <> '' group by category order by count(*) desc limit 80`) as { category: string }[];
  const v = (k: string) => String(l?.[k] ?? "");
  // A version of 0 means the overlay row doesn't exist yet; the action creates it and then expects version 1.
  const version = l ? (Number(l.version) || 1) : 0;
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label={l ? "Edit listing" : "Add listing"}>
      <div className="drawer-h"><div><div className="muted small">{l ? `#${editId} · ${DIR_LABEL[dir]}` : "New listing"}</div><h2>{l ? <span dangerouslySetInnerHTML={{ __html: `Edit ${l.name}` }} /> : "Add listing"}</h2></div>
        <div className="x"><a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Collapse" : "Expand"}><Icon name="external" size={16} /></a><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      {!l && (
        <nav className="seg" aria-label="Listing type" style={{ marginBottom: 10 }}>
          {(["business", "church", "mosque"] as Dir[]).map((x) => <a key={x} href={link(BASE, sp, { dir: x })} aria-current={dir === x ? "page" : undefined}>{DIR_LABEL[x]}</a>)}
        </nav>
      )}
      <form action={saveListing} data-warn>
        <input type="hidden" name="directory" value={dir} /><input type="hidden" name="return" value={link(BASE, sp, {})} />
        {l && <><input type="hidden" name="listing" value={editId!} /><input type="hidden" name="version" value={version} /></>}
        <div className="field"><label htmlFor="fn">Name <span className="req">*</span></label><input id="fn" name="name" defaultValue={v("name").replace(/&amp;/g, "&")} required maxLength={200} /></div>
        <div className="field"><label htmlFor="fc">{dir === "business" ? "Service category" : "Category"} <span className="req">*</span></label><input id="fc" name="category" defaultValue={v("category")} required maxLength={120} list="dir-cats" /><datalist id="dir-cats">{cats.map((c) => <option key={c.category} value={c.category} />)}</datalist></div>
        <div className="field"><label htmlFor="fb">Description</label><textarea id="fb" name="blurb" defaultValue={v("blurb")} maxLength={600} style={{ minHeight: 70 }} /></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fco">Country</label><input id="fco" name="country" defaultValue={v("country")} maxLength={80} /></div>
          <div className="field"><label htmlFor="fs">State or province</label><input id="fs" name="state" defaultValue={v("state")} maxLength={80} /></div>
          <div className="field"><label htmlFor="fci">City</label><input id="fci" name="city" defaultValue={v("city")} maxLength={120} /></div>
          <div className="field"><label htmlFor="fp">Public phone</label><input id="fp" name="phone" defaultValue={v("phone")} maxLength={40} /></div>
          <div className="field"><label htmlFor="flat">Latitude</label><input id="flat" name="lat" inputMode="decimal" defaultValue={l?.lat != null ? String(l.lat) : ""} /></div>
          <div className="field"><label htmlFor="flon">Longitude</label><input id="flon" name="lon" inputMode="decimal" defaultValue={l?.lon != null ? String(l.lon) : ""} /></div>
        </div>
        <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="online" defaultChecked={Boolean(d.online)} /> Online only (no public location)</label>
        {[...DETAIL_FIELDS.shared, ...DETAIL_FIELDS[dir]].map((f) => (
          <div className="field" key={f.key}><label htmlFor={`d_${f.key}`}>{f.label}</label>
            {f.long ? <textarea id={`d_${f.key}`} name={`d_${f.key}`} defaultValue={d[f.key] ?? ""} maxLength={2000} style={{ minHeight: 60 }} placeholder={f.hint} /> : <input id={`d_${f.key}`} name={`d_${f.key}`} defaultValue={d[f.key] ?? ""} maxLength={300} placeholder={f.hint} />}</div>
        ))}
        {dir === "business" && <>
          <div className="field"><label htmlFor="fk">Keywords</label><input id="fk" name="keywords" defaultValue={v("keywords")} maxLength={400} /></div>
          <div className="field"><label htmlFor="fsa">Service areas</label><input id="fsa" name="service_areas" defaultValue={v("service_areas")} maxLength={400} /></div>
          <div className="field"><label htmlFor="fl">Licences (as stated by the business)</label><input id="fl" name="licenses" defaultValue={v("licenses")} maxLength={400} /><span className="hint">Recording a licence here doesn&apos;t verify it. Use Ownership → Add a verification for that.</span></div>
        </>}
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fil">Images are</label><select id="fil" name="image_label" defaultValue={String(l?.image_label ?? "unknown")}><option value="unknown">Not recorded</option><option value="owner">Provided by the owner</option><option value="illustrative">Illustrative (not the actual place)</option></select></div>
          <div className="field"><label htmlFor="fps">Photo source</label><input id="fps" name="photo_source" defaultValue={String(l?.photo_source ?? "")} maxLength={300} /></div>
        </div>
        <div className="field"><label htmlFor="fpr">Photo rights</label><input id="fpr" name="photo_rights" defaultValue={String(l?.photo_rights ?? "")} maxLength={300} placeholder="Owner permission, free licence, …" /></div>
        <p className="small muted">Logo and photo uploads need file storage (Vercel Blob), which isn&apos;t connected yet. Existing images stay as they are.</p>
        {l ? <div className="field"><label htmlFor="frs">Reason for the change <span className="muted">(optional, kept in history)</span></label><input id="frs" name="reason" maxLength={300} /></div> : <>
          <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="not_duplicate" /> This is not a duplicate of an existing listing</label>
          {can(staff, "directory.publish") && <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="publish_now" /> Publish immediately (otherwise it waits in review)</label>}
          <p className="small muted">New listings start unclaimed and unverified. Only organisation contact details belong here, never a private person&apos;s.</p>
        </>}
        <div className="row-actions"><button className="btn-a">{l ? "Save changes" : "Create listing"}</button><a href={close}>Cancel</a></div>
      </form>
    </aside>
  );
}
