import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when, money } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, GIG_PUB, MODE, GIG_COLS, GIG_FROM, gigFees, type Gig } from "@/lib/admin/gigs";
import { saveGig, setGigPublication, setListingFee, saveFees, gigNote } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
const FEE: Record<string, [string, string]> = { not_required: ["Free allowance", "muted"], unpaid: ["Listing fee unpaid", "warn"], paid: ["Listing fee paid", "ok"], refund_due: ["Fee refund due", "bad"], refunded: ["Fee refunded", "muted"], waived: ["Fee waived", "muted"] };
const SORTS: Record<string, string> = { recent: "Recently updated", title: "Title A–Z", price: "Lowest price" };

export async function Gigs({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const f = { pub: Object.keys(GIG_PUB).includes(sp.pub ?? "") ? sp.pub! : "", cat: (sp.cat ?? "").slice(0, 80), loc: (sp.loc ?? "").slice(0, 80), mode: Object.keys(MODE).includes(sp.mode ?? "") ? sp.mode! : "" };
  const sort = SORTS[sp.sort ?? ""] ? sp.sort! : "recent";
  const [cats, rows] = await Promise.all([
    sql`select category, count(*)::int n from gigs where category <> '' group by 1 order by 2 desc limit 40` as unknown as Promise<{ category: string; n: number }[]>,
    sql`select ${GIG_COLS} from ${GIG_FROM}
      where (${f.pub} = '' or g.publication = ${f.pub}) and (${f.cat} = '' or g.category = ${f.cat}) and (${f.mode} = '' or g.delivery_mode = ${f.mode}) and (${f.loc} = '' or g.service_area ilike ${`%${f.loc}%`})
        and (${q} = '' or g.title ilike ${like} or coalesce(u.name, '') ilike ${like} or g.id::text = ${q})
      order by ${sort === "title" ? sql`lower(g.title)` : sort === "price" ? sql`g.price_from_minor` : sql`g.updated_at desc`}, g.id limit ${PER + 1} offset ${(page - 1) * PER}` as unknown as Promise<Gig[]>,
  ]);
  const shown = rows.slice(0, PER);
  const filtered = q || Object.values(f).some(Boolean);
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="gigs" />
        <input type="search" name="q" defaultValue={q} placeholder="Title, provider or gig ID" aria-label="Search gigs" />
        <select name="pub" defaultValue={f.pub} aria-label="Status"><option value="">Any status</option>{Object.entries(GIG_PUB).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="cat" defaultValue={f.cat} aria-label="Category"><option value="">Any category</option>{cats.map((c) => <option key={c.category} value={c.category}>{c.category} ({c.n})</option>)}</select>
        <select name="mode" defaultValue={f.mode} aria-label="Delivery"><option value="">Online or in person</option>{Object.entries(MODE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input name="loc" defaultValue={f.loc} placeholder="Service area" aria-label="Service area" />
        <select name="sort" defaultValue={sort} aria-label="Sort">{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {filtered && <a className="btn-a ghost" href={link(BASE, {}, { tab: "gigs" })}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{filtered ? "No gigs match these filters." : "No gigs yet."}</b>{filtered ? <a href={link(BASE, {}, { tab: "gigs" })}>Clear filters</a> : can(staff, "gigs.edit") ? <a href={link(BASE, {}, { tab: "gigs", new: "gig" })}>Add a gig</a> : "Gigs from WordPress appear here once copied."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Gig</th><th>Provider</th><th className="num">From</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>{shown.map((g) => (
            <tr key={g.id} className={sp.open === String(g.id) ? "sel" : undefined}>
              <td><div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {g.images[0] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={g.images[0]} alt="" width={40} height={40} loading="lazy" style={{ borderRadius: 8, objectFit: "cover", flex: "none" }} /> : <span className="thumb" style={{ width: 40, height: 40, flex: "none" }}><Icon name="briefcase" size={16} /></span>}
                <span style={{ minWidth: 0 }}><a className="ttl" href={link(BASE, sp, { open: String(g.id), new: undefined, edit: undefined })}>{g.title}</a><span className="sub">{[g.category, MODE[g.delivery_mode], g.service_area].filter(Boolean).join(" · ")}</span></span>
              </div></td>
              <td>{g.provider_name ?? "Member"}</td>
              <td className="num">{money(g.price_from_minor, g.currency)}</td>
              <td><Pill v={GIG_PUB[g.publication]} /><span className="sub">{FEE[g.listing_fee_state]?.[0]}</span></td>
              <td className="nowrap small">{when(g.updated_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function load(id: string) {
  if (!/^\d{1,12}$/.test(id)) return null;
  const [g] = (await sql`select ${GIG_COLS} from ${GIG_FROM} where g.id = ${id}`) as Gig[];
  return g ?? null;
}

export async function GigPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const g = await load(id);
  if (!g) return <aside className="panel drawer"><div className="empty"><b>Gig not found.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const H = ({ op }: { op: string }) => <><input type="hidden" name="gig" value={g.id} /><input type="hidden" name="op" value={op} /><input type="hidden" name="return" value={here} /></>;
  const pub = can(staff, "gigs.publish");
  return (
    <aside className="panel drawer" aria-label="Gig details">
      <div className="drawer-h">
        {g.images[0] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={g.images[0]} alt="" width={64} height={64} style={{ borderRadius: 10, objectFit: "cover" }} /> : <span className="thumb" style={{ width: 64, height: 64 }}><Icon name="briefcase" /></span>}
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Gig #{g.id}{g.wp_id ? ` · WordPress ${g.wp_id}` : ""}{g.category ? ` · ${g.category}` : ""}</div>
          <h2>{g.title}</h2>
          <div className="muted small">{g.provider_name ?? "Member"} · {MODE[g.delivery_mode]}{g.service_area ? ` · ${g.service_area}` : ""}</div>
          <div className="states"><Pill v={GIG_PUB[g.publication]} /><Pill v={FEE[g.listing_fee_state]} /></div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="row-actions" style={{ marginTop: 0, flexWrap: "wrap" }}>
        {can(staff, "gigs.edit") && <a className="btn-a sm" href={link(BASE, sp, { edit: String(g.id), open: undefined })}><Icon name="pencil" size={14} /> Edit</a>}
        <span className="btn-a ghost sm" aria-disabled="true" title="The public gig pages still run on WordPress">Public page: on WordPress</span>
        <a className="btn-a ghost sm" href={link(BASE, {}, { tab: "providers", open: String(g.provider_id) })}><Icon name="user" size={14} /> Provider</a>
        <a className="btn-a ghost sm" href={link(BASE, {}, { q: String(g.title).slice(0, 40) })}><Icon name="list" size={14} /> Bookings ({g.bookings})</a>
      </div>
      <dl className="kv">
        <dt>Description</dt><dd style={{ whiteSpace: "pre-wrap" }}>{g.description || <span className="muted">None</span>}</dd>
        <dt>Packages</dt><dd>{g.packages.length ? g.packages.map((p, i) => <span key={i} className="sub" style={{ color: "inherit" }}><b>{p.name}</b> · {money(p.price_minor, g.currency)}{p.duration_min ? ` · ${p.duration_min} min` : ""}{p.deliverables ? ` · ${p.deliverables}` : ""}</span>) : `From ${money(g.price_from_minor, g.currency)}`}</dd>
        <dt>Availability</dt><dd>{g.availability || "—"}</dd>
        <dt>Requirements</dt><dd>{g.requirements || "—"}</dd>
        <dt>Cancellation policy</dt><dd>{g.cancellation_policy || "None set"}<span className="sub">Version {g.policy_version}. Bookings keep the version they were bought under.</span></dd>
        <dt>Media</dt><dd>{g.images.length} image{g.images.length === 1 ? "" : "s"} · rights: {g.image_rights}</dd>
        <dt>Entitlement</dt><dd>{g.entitlement === "free_allowance" ? "Free gig allowance" : g.entitlement === "listing_fee" ? "Paid listing" : "None"}{g.listing_payment_ref ? <span className="sub">{g.listing_payment_ref}</span> : null}</dd>
        {g.review_reason && <><dt>Review note</dt><dd>{g.review_reason}</dd></>}
        <dt>Updated</dt><dd>{when(g.updated_at)}</dd>
      </dl>
      <h3>Publication</h3>
      <div className="row-actions" style={{ flexWrap: "wrap" }}>
        {can(staff, "gigs.edit") && ["draft", "changes_requested"].includes(g.publication) && <form action={setGigPublication}><H op="submit" /><button className="btn-a sm">Submit for review</button></form>}
        {pub && ["in_review", "changes_requested", "draft"].includes(g.publication) && <form action={setGigPublication}><H op="approve" /><button className="btn-a sm" data-confirm="Publish this gig?">Approve and publish</button></form>}
        {pub && g.publication === "paused" && <form action={setGigPublication}><H op="resume" /><button className="btn-a sm">Resume</button></form>}
        {pub && g.publication === "archived" && <form action={setGigPublication}><H op="restore" /><button className="btn-a ghost sm">Restore as draft</button></form>}
      </div>
      {pub && g.publication === "in_review" && (
        <form action={setGigPublication}><input type="hidden" name="gig" value={g.id} /><input type="hidden" name="return" value={here} />
          <div className="field"><label htmlFor="gr">Reason <span className="muted">(shared with the provider)</span></label><input id="gr" name="reason" maxLength={1000} /></div>
          <div className="row-actions"><button className="btn-a ghost sm" name="op" value="changes">Request changes</button><button className="btn-a ghost sm" name="op" value="reject">Reject</button></div>
        </form>
      )}
      {pub && ["published", "draft", "in_review", "changes_requested", "paused"].includes(g.publication) && (
        <details className="more"><summary>Pause or archive</summary>
          <form action={setGigPublication}><input type="hidden" name="gig" value={g.id} /><input type="hidden" name="return" value={here} />
            <input name="reason" required minLength={3} placeholder="Reason" aria-label="Reason" /> {g.publication === "published" && <button className="btn-a ghost sm" name="op" value="pause">Pause</button>} <button className="btn-a ghost sm" name="op" value="archive">Archive</button>
          </form></details>
      )}
      {(can(staff, "bookings.finance") || can(staff, "finance.refund")) && g.entitlement === "listing_fee" && (
        <details className="more"><summary>Listing fee</summary>
          {g.listing_fee_state === "unpaid" && can(staff, "bookings.finance") && <form action={setListingFee}><H op="paid" /><input name="ref" placeholder="Payment reference (cs_… / pi_…)" aria-label="Payment reference" required /> <button className="btn-a ghost sm">Record payment</button></form>}
          {g.listing_fee_state === "unpaid" && can(staff, "finance.refund") && <form action={setListingFee}><H op="waive" /><input name="reason" placeholder="Why it's waived" aria-label="Waive reason" required /> <button className="btn-a ghost sm">Waive fee</button></form>}
          {g.listing_fee_state === "refund_due" && can(staff, "finance.refund") && <form action={setListingFee}><H op="refunded" /><input name="ref" placeholder="Stripe refund id (re_…)" aria-label="Refund id" required /> <button className="btn-a ghost sm">Record refund</button></form>}
          <p className="small muted">Recorded here for the admin only. Charges and refunds are made in Stripe.</p>
        </details>
      )}
      <h3>Activity</h3>
      <form action={gigNote}><input type="hidden" name="type" value="gig" /><input type="hidden" name="id" value={g.id} /><input type="hidden" name="return" value={here} />
        <div className="field"><label htmlFor="gn" className="sr-only">Internal note</label><textarea id="gn" name="body" required minLength={2} maxLength={4000} placeholder="Internal note (staff only)" style={{ minHeight: 50 }} /></div>
        <button className="btn-a ghost sm">Add note</button></form>
      <RecordTimeline type="gig" id={String(g.id)} />
    </aside>
  );
}

export async function GigForm({ sp, staff, expanded }: { sp: SP; staff: Staff; expanded: boolean }) {
  const editing = sp.edit && /^\d{1,12}$/.test(sp.edit) ? sp.edit : null;
  const g = editing ? await load(editing) : null;
  const close = link(BASE, sp, { new: undefined, edit: undefined, expand: undefined, open: editing ?? undefined });
  if (editing && !g) return <aside className="panel drawer"><div className="empty"><b>Gig not found.</b><a href={close}>Close</a></div></aside>;
  const fees = await gigFees();
  const pk = [0, 1, 2].map((i) => g?.packages[i]);
  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label={editing ? "Edit gig" : "Add gig"}>
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">{editing ? `Gig #${editing}` : "New gig"}</div><h2>{editing ? "Edit gig" : "Add gig"}</h2></div>
        <div className="x"><a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label="Expand"><Icon name="external" size={16} /></a><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <form action={saveGig} data-warn>
        <input type="hidden" name="return" value={close} />
        {g && <><input type="hidden" name="gig" value={g.id} /><input type="hidden" name="version" value={g.version} /></>}
        {!g && <div className="field"><label htmlFor="gp">Provider&apos;s member email or username</label><input id="gp" name="provider" required maxLength={120} /><span className="hint">Uses one of their {fees.free_gigs} free gigs if any are left; otherwise the {money(fees.listing_fee_minor, fees.currency)} listing fee applies. Limit {fees.max_active} active gigs.</span></div>}
        <div className="field"><label htmlFor="gt">Title</label><input id="gt" name="title" required minLength={4} maxLength={140} defaultValue={g?.title} /></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="gc">Category</label><input id="gc" name="category" maxLength={80} defaultValue={g?.category} /></div>
          <div className="field"><label htmlFor="gcu">Currency</label><input id="gcu" name="currency" maxLength={3} defaultValue={(g?.currency ?? "usd").toUpperCase()} /></div>
          <div className="field"><label htmlFor="gm">Delivery</label><select id="gm" name="delivery_mode" defaultValue={g?.delivery_mode ?? "online"}>{Object.entries(MODE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="ga">Service area <span className="muted">(for in-person work)</span></label><input id="ga" name="service_area" maxLength={200} defaultValue={g?.service_area} /></div>
          <div className="field"><label htmlFor="gd">Typical duration (minutes)</label><input id="gd" name="duration_min" inputMode="numeric" defaultValue={g?.duration_min ?? ""} /></div>
          <div className="field"><label htmlFor="gir">Image rights</label><select id="gir" name="image_rights" defaultValue={g?.image_rights ?? "unknown"}><option value="unknown">Unknown</option><option value="provider">Supplied by the provider</option><option value="licensed">Licensed</option><option value="own">Our own</option></select></div>
        </div>
        <div className="field"><label htmlFor="gde">Description</label><textarea id="gde" name="description" maxLength={8000} defaultValue={g?.description} style={{ minHeight: 90 }} /></div>
        <fieldset className="field"><legend>Packages and prices</legend>
          {pk.map((p, i) => (
            <div key={i} className="grid g2" style={{ gap: 8, marginBottom: 8 }}>
              <input name={`pk_name_${i}`} placeholder={`Package ${i + 1} name`} aria-label={`Package ${i + 1} name`} maxLength={60} defaultValue={p?.name} required={i === 0} />
              <input name={`pk_price_${i}`} placeholder="Price" aria-label={`Package ${i + 1} price`} inputMode="decimal" defaultValue={p ? (p.price_minor / 100).toFixed(2) : ""} required={i === 0} />
              <input name={`pk_del_${i}`} placeholder="Deliverables" aria-label={`Package ${i + 1} deliverables`} maxLength={500} defaultValue={p?.deliverables} />
              <input name={`pk_dur_${i}`} placeholder="Duration (min)" aria-label={`Package ${i + 1} duration`} inputMode="numeric" defaultValue={p?.duration_min ?? ""} />
            </div>
          ))}
        </fieldset>
        <div className="field"><label htmlFor="gav">Availability</label><input id="gav" name="availability" maxLength={500} defaultValue={g?.availability} placeholder="e.g. Weekends, 2 weeks' notice" /></div>
        <div className="field"><label htmlFor="grq">Requirements from the buyer</label><textarea id="grq" name="requirements" maxLength={2000} defaultValue={g?.requirements} style={{ minHeight: 50 }} /></div>
        <div className="field"><label htmlFor="gcp">Cancellation policy</label><textarea id="gcp" name="cancellation_policy" maxLength={3000} defaultValue={g?.cancellation_policy} style={{ minHeight: 60 }} /><span className="hint">Changing it creates a new version; existing bookings keep theirs.</span></div>
        <div className="field"><label htmlFor="gim">Image links <span className="muted">(one per line, https)</span></label><textarea id="gim" name="images" maxLength={2000} defaultValue={g?.images.join("\n")} style={{ minHeight: 50 }} /></div>
        <div className="row-actions"><button className="btn-a">{editing ? "Save changes" : "Create draft"}</button><a className="btn-a ghost" href={close}>Cancel</a></div>
        <p className="small muted">{staff.name} is recorded as the editor.</p>
      </form>
    </aside>
  );
}

export async function FeeForm({ sp }: { sp: SP }) {
  const close = link(BASE, sp, { fees: undefined });
  const f = await gigFees();
  const [u] = (await sql`select s.updated_at, u.name from admin_settings s left join "user" u on u.id = s.updated_by where s.key = 'gig_fees'`) as { updated_at: string; name: string | null }[];
  return (
    <aside className="panel drawer" aria-label="Fee settings">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">Gigs &amp; Bookings</div><h2>Fee settings</h2></div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <div className="banner info small"><Icon name="alert" size={16} /> <span>WordPress still charges gig fees from its own code (Snippet 235). These settings are what this app will use when the marketplace moves. Each booking keeps the rule it was made under.</span></div>
      <p className="small muted">Source: {f.source || "not recorded"}{u ? ` · last changed ${when(u.updated_at)}${u.name ? ` by ${u.name}` : ""}` : ""}</p>
      <form action={saveFees} data-warn><input type="hidden" name="return" value={close} />
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="fl">Listing fee per gig</label><input id="fl" name="listing_fee" inputMode="decimal" required defaultValue={(f.listing_fee_minor / 100).toFixed(2)} /></div>
          <div className="field"><label htmlFor="fc">Currency</label><input id="fc" name="currency" maxLength={3} required defaultValue={f.currency.toUpperCase()} /></div>
          <div className="field"><label htmlFor="fr">Booking fee (%)</label><input id="fr" name="rate" inputMode="decimal" required defaultValue={Math.round(f.booking_fee_rate * 1000) / 10} /></div>
          <div className="field"><label htmlFor="ff">Free gigs per provider</label><input id="ff" name="free_gigs" inputMode="numeric" required defaultValue={f.free_gigs} /></div>
          <div className="field"><label htmlFor="fm">Active gigs per provider</label><input id="fm" name="max_active" inputMode="numeric" required defaultValue={f.max_active} /></div>
        </div>
        <div className="field"><label htmlFor="fy">Reason for the change</label><input id="fy" name="reason" required minLength={5} maxLength={500} /></div>
        <button className="btn-a">Save fee rule</button>
      </form>
    </aside>
  );
}
