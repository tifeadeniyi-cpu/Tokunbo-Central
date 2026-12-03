import { sql } from "@/lib/db";
import { can, staffUsers, type Staff } from "@/lib/admin/permissions";
import { ago, day, when, maskEmail } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { DIR_LABEL, TAB_OF, type Dir } from "@/lib/admin/directory";
import { moderateReview, decideCorrection } from "./actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/directory/";
const PER = 25;
const REV: Record<string, [string, string]> = { pending: ["Held for review", "warn"], approved: ["Published", "ok"], rejected: ["Hidden", "muted"] };
const Stars = ({ n }: { n: number }) => <span aria-label={`${n} of 5 stars`}>{"★".repeat(n)}<span className="muted">{"☆".repeat(5 - n)}</span></span>;

// ---------- Reviews ----------

export async function Reviews({ sp }: { sp: SP }) {
  const page = pageNum(sp.page);
  const st = ["pending", "approved", "rejected", "escalated", "all"].includes(sp.rst ?? "") ? sp.rst! : "pending";
  const rating = /^[1-5]$/.test(sp.rating ?? "") ? Number(sp.rating) : 0;
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const rows = (await sql`select r.id, r.rating, r.body, r.status, r.created_at, l.wp_id, l.name listing, l.directory::text dir, u.name author, coalesce(w.escalated, false) escalated
    from listing_reviews r left join listings l on l.wp_id = r.listing_wp_id left join "user" u on u.id = r.user_id
    left join admin_work w on w.object_type = 'review' and w.object_id = r.id::text
    where (${st} = 'all' or (${st} = 'escalated' and coalesce(w.escalated, false)) or r.status = ${st})
      and (${rating} = 0 or r.rating = ${rating}) and (${q} = '' or l.name ilike ${like} or r.body ilike ${like} or u.name ilike ${like})
    order by r.created_at ${st === "pending" ? sql`asc` : sql`desc`} limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; rating: number; body: string; status: string; created_at: string; wp_id: number; listing: string | null; dir: Dir | null; author: string | null; escalated: boolean }[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="reviews" />
        <input type="search" name="q" defaultValue={q} placeholder="Search listing, text or author" aria-label="Search reviews" />
        <select name="rst" defaultValue={st} aria-label="Review status"><option value="pending">Held for review</option><option value="approved">Published</option><option value="rejected">Hidden</option><option value="escalated">Escalated</option><option value="all">All</option></select>
        <select name="rating" defaultValue={rating || ""} aria-label="Rating"><option value="">Any rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
      </form>
      <p className="small muted">A low rating is not a reason to hide a review. Hide only for rule breaks (spam, abuse, conflict of interest, private details); the listing&apos;s plan never changes moderation. Hidden reviews are kept and can be restored.</p>
      {shown.length === 0 ? <div className="empty"><b>No reviews {st === "pending" ? "waiting" : "match"}.</b>Member reviews submitted on listing pages arrive here.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Review</th><th>Listing</th><th>Rating</th><th>Status</th><th>Submitted</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(r.id) })}>{r.body ? r.body.slice(0, 90) + (r.body.length > 90 ? "…" : "") : "(rating only)"}</a><span className="sub">{r.author ?? "Member"}</span></td>
              <td className="small"><span dangerouslySetInnerHTML={{ __html: r.listing ?? `#${r.wp_id}` }} />{r.dir && <span className="sub">{DIR_LABEL[r.dir]}</span>}</td>
              <td><Stars n={r.rating} /></td>
              <td><span className={`pill ${REV[r.status]![1]}`}>{REV[r.status]![0]}</span>{r.escalated && <span className="sub t-warn">Escalated</span>}</td>
              <td className="small">{ago(r.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {rows.length > PER && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
      </div>
    </>
  );
}

export async function ReviewPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  if (!/^\d{1,12}$/.test(id)) return null;
  const [r] = (await sql`select r.*, l.name listing, l.path, l.directory::text dir, l.owner_wp_user, u.name author, u.id uid, u."wpUserId" author_wp, coalesce(w.escalated, false) escalated,
      (select count(*)::int from listing_reviews x where x.user_id = r.user_id) author_reviews,
      (select count(*)::int from listing_reviews x where x.user_id = r.user_id and x.status = 'rejected') author_hidden
    from listing_reviews r left join listings l on l.wp_id = r.listing_wp_id left join "user" u on u.id = r.user_id left join admin_work w on w.object_type = 'review' and w.object_id = r.id::text
    where r.id = ${id}`) as Record<string, unknown>[];
  if (!r) return <aside className="panel drawer"><div className="empty"><b>Review not found.</b><a href={close}>Close</a></div></aside>;
  const [agg] = (await sql`select count(*)::int n, round(avg(rating)::numeric, 1)::float avg from listing_reviews where listing_wp_id = ${Number(r.listing_wp_id)} and status = 'approved'`) as { n: number; avg: number | null }[];
  const isOwner = r.owner_wp_user != null && r.owner_wp_user === r.author_wp;
  const status = String(r.status);
  const dir = (r.dir ?? "business") as Dir;
  return (
    <aside className="panel drawer" aria-label="Review details">
      <div className="drawer-h"><div style={{ minWidth: 0 }}>
        <div className="muted small">Review #{id} · {when(String(r.created_at))}</div>
        <h2><Stars n={Number(r.rating)} /></h2>
        <div className="states"><span className={`pill ${REV[status]![1]}`}>{REV[status]![0]}</span>{r.escalated ? <span className="pill warn">Escalated</span> : null}{isOwner ? <span className="pill warn">Written by the listing owner</span> : null}</div>
      </div><div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <blockquote className="quote" style={{ whiteSpace: "pre-line" }}>{String(r.body || "") || <span className="muted">(rating only, no text)</span>}</blockquote>
      <dl className="kv">
        <dt>Listing</dt><dd><a href={link(BASE, {}, { tab: TAB_OF[dir], open: String(r.listing_wp_id), ltab: "reviews" })} dangerouslySetInnerHTML={{ __html: String(r.listing ?? `#${r.listing_wp_id}`) }} /> <span className="muted">({DIR_LABEL[dir]})</span></dd>
        <dt>Public rating now</dt><dd>{agg?.avg ?? "—"} from {agg?.n ?? 0} published review{agg?.n === 1 ? "" : "s"} <span className="muted">· recalculated on every change</span></dd>
        <dt>Author</dt><dd>{r.uid ? <a href={`/manage/members/?open=${r.uid}`}>{String(r.author)}</a> : "Member"} <span className="muted">· {Number(r.author_reviews)} review{Number(r.author_reviews) === 1 ? "" : "s"} written, {Number(r.author_hidden)} hidden</span></dd>
      </dl>
      {can(staff, "directory.reviews") ? (
        <form action={moderateReview} data-warn><input type="hidden" name="review" value={id} /><input type="hidden" name="return" value={link(BASE, sp, {})} />
          <div className="field"><label htmlFor="rreason">Reason <span className="muted">(required to hold, hide or escalate; recorded, not shown publicly)</span></label>            <input id="rreason" name="reason" maxLength={600} list="rev-reasons" /><datalist id="rev-reasons"><option value="Spam or advertising" /><option value="Abusive or hateful language" /><option value="Conflict of interest (owner, staff or competitor)" /><option value="Shares private personal details" /><option value="Not about this place" /><option value="Checked: follows the review rules" /></datalist></div>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            {status !== "approved" && <button className="btn-a sm" name="op" value={status === "rejected" ? "restore" : "approve"}>{status === "rejected" ? "Restore" : "Publish"}</button>}
            {status === "approved" && <button className="btn-a ghost sm" name="op" value="hold">Hold for review</button>}
            {status !== "rejected" && <button className="btn-a ghost sm" name="op" value="hide" data-confirm="Hide this review? It's kept and can be restored.">Hide</button>}
            {!r.escalated && <button className="btn-a ghost sm" name="op" value="escalate">Escalate</button>}
          </div>
        </form>
      ) : <p className="small muted">Moderating reviews needs the reviews permission.</p>}
      <p className="small muted">Not supported on the site yet: member reports on reviews and owner responses. Both need public-site changes first.</p>
      <h3 style={{ marginTop: 12 }}>History</h3>
      <RecordTimeline type="review" id={id} />
    </aside>
  );
}

// ---------- Corrections ----------

const KIND: Record<string, string> = { contact: "Incorrect contact details", address: "Changed address", closed: "Closed", category: "Wrong category", hours: "Incorrect hours", duplicate: "Duplicate listing", photo: "Inappropriate photo", other: "Other" };
const CST: Record<string, [string, string]> = { open: ["Open", "warn"], clarification: ["Needs clarification", "warn"], accepted: ["Accepted", "ok"], rejected: ["Rejected", "muted"] };

export async function Corrections({ sp }: { sp: SP }) {
  const page = pageNum(sp.page);
  const st = ["open", "accepted", "rejected", "all"].includes(sp.xst ?? "") ? sp.xst! : "open";
  const kind = KIND[sp.kind ?? ""] ? sp.kind! : "";
  const rows = (await sql`select c.id, c.kind, c.field, c.proposed, c.status, c.created_at, c.source, l.wp_id, l.name listing, l.directory::text dir, u.name assignee
    from listing_corrections c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.assignee_id
    where (${st} = 'all' or (${st} = 'open' and c.status in ('open','clarification')) or c.status = ${st}) and (${kind} = '' or c.kind = ${kind})
    order by c.created_at ${st === "open" ? sql`asc` : sql`desc`} limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; kind: string; field: string; proposed: string; status: string; created_at: string; source: string; wp_id: number; listing: string | null; dir: Dir | null; assignee: string | null }[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="corrections" />
        <select name="xst" defaultValue={st} aria-label="Correction status"><option value="open">Open</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="all">All</option></select>
        <select name="kind" defaultValue={kind} aria-label="Type"><option value="">Any type</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
      </form>
      <p className="small muted">Corrections are logged by staff from a listing (Overview → Log a correction). A public “suggest a correction” form on listing pages isn&apos;t built yet.</p>
      {shown.length === 0 ? <div className="empty"><b>No corrections {st === "open" ? "waiting" : "match"}.</b>Logged corrections appear here for a decision.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Correction</th><th>Listing</th><th>Assigned</th><th>Status</th><th>Received</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.id} className={sp.open === String(c.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(c.id) })}>{KIND[c.kind]}</a><span className="sub">{c.field ? `${c.field.replace("details.", "")} → ${c.proposed.slice(0, 60)}` : c.proposed.slice(0, 80)}</span></td>
              <td className="small"><span dangerouslySetInnerHTML={{ __html: c.listing ?? `#${c.wp_id}` }} />{c.dir && <span className="sub">{DIR_LABEL[c.dir]}</span>}</td>
              <td className="small">{c.assignee ?? <span className="muted">Unassigned</span>}</td>
              <td><span className={`pill ${CST[c.status]![1]}`}>{CST[c.status]![0]}</span></td>
              <td className="small">{ago(c.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {rows.length > PER && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}
      </div>
    </>
  );
}

const COL: Record<string, string> = { name: "name", category: "category", phone: "phone", city: "city", country: "country", state: "state", blurb: "blurb" };

export async function CorrectionPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [c] = (await sql`select c.*, u.name assignee, d.name decider from listing_corrections c left join "user" u on u.id = c.assignee_id left join "user" d on d.id = c.decided_by where c.id = ${id}`) as Record<string, unknown>[];
  if (!c) return <aside className="panel drawer"><div className="empty"><b>Correction not found.</b><a href={close}>Close</a></div></aside>;
  const [l] = (await sql`select l.*, a.details from listings l left join listing_admin a on a.wp_id = l.wp_id where l.wp_id = ${Number(c.listing_wp_id)}`) as (Record<string, unknown> & { details: Record<string, string> | null })[];
  const field = String(c.field ?? "");
  const current = !l ? "" : field.startsWith("details.") ? (l.details ?? {})[field.slice(8)] ?? "" : COL[field] ? String(l[COL[field]!] ?? "") : "";
  const team = await staffUsers();
  const decided = ["accepted", "rejected"].includes(String(c.status));
  const dir = (l?.directory ?? "business") as Dir;
  const H = () => <><input type="hidden" name="correction" value={id} /><input type="hidden" name="version" value={Number(c.version)} /><input type="hidden" name="return" value={link(BASE, sp, {})} /></>;
  const pii = can(staff, "members.pii");
  return (
    <aside className="panel drawer" aria-label="Correction details">
      <div className="drawer-h"><div style={{ minWidth: 0 }}>
        <div className="muted small">Correction #{id} · {when(String(c.created_at))}</div>
        <h2>{KIND[String(c.kind)]}</h2>
        <div className="states"><span className={`pill ${CST[String(c.status)]![1]}`}>{CST[String(c.status)]![0]}</span><span className="pill muted">{c.assignee ? `Assigned to ${String(c.assignee)}` : "Unassigned"}</span></div>
      </div><div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <p className="small">Listing: {l ? <a href={link(BASE, {}, { tab: TAB_OF[dir], open: String(l.wp_id) })} dangerouslySetInnerHTML={{ __html: String(l.name) }} /> : `#${String(c.listing_wp_id)} (missing)`}{l ? <span className="muted"> · {DIR_LABEL[dir]} · {[l.city, l.country].filter(Boolean).join(", ")}</span> : null}</p>
      <div className="grid g2" style={{ gap: 10 }}>
        <div className="panel" style={{ padding: 12 }}><div className="small muted">Current{field ? ` · ${field.replace("details.", "")}` : ""}</div><div style={{ whiteSpace: "pre-line" }}>{c.kind === "closed" ? (l?.status === "publish" ? "Listed as open" : "Not public") : current || <span className="muted">{field ? "Empty" : "Not tied to one field"}</span>}</div></div>
        <div className="panel" style={{ padding: 12, borderColor: "var(--accent, #b8860b)" }}><div className="small muted">Proposed</div><div style={{ whiteSpace: "pre-line" }}>{c.kind === "closed" ? "Permanently closed" : String(c.proposed || "") || <span className="muted">No value given</span>}</div></div>
      </div>
      <dl className="kv" style={{ marginTop: 10 }}>
        <dt>Source</dt><dd>{String(c.source || "—")}</dd>
        {c.evidence ? <><dt>Evidence</dt><dd>{String(c.evidence)}</dd></> : null}
        <dt>Reported by</dt><dd>{String(c.submitter_name || "") || "—"}{c.submitter_email ? <span className="muted"> · {pii ? String(c.submitter_email) : maskEmail(String(c.submitter_email))} (private)</span> : null}</dd>
        {c.decision_reason ? <><dt>Decision</dt><dd>{String(c.decision_reason)}{c.decider ? ` · ${String(c.decider)}` : ""}{c.decided_at ? ` · ${day(String(c.decided_at))}` : ""}</dd></> : null}
      </dl>
      {can(staff, "directory.corrections") && (
        <>
          <form action={decideCorrection} className="filters"><H /><input type="hidden" name="op" value="assign" />
            <select name="assignee" defaultValue={String(c.assignee_id ?? "")} aria-label="Assign to"><option value="">Unassigned</option><option value="me">Me</option>{team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <button className="btn-a ghost sm">Assign</button></form>
          {!decided ? (
            <form action={decideCorrection} data-warn style={{ marginTop: 8 }}><H />
              <div className="field"><label htmlFor="xreason">Reason <span className="muted">(needed to reject, ask for clarification or escalate)</span></label><textarea id="xreason" name="reason" maxLength={1000} style={{ minHeight: 60 }} /></div>
              <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify_owner" /> Tell the listing owner when accepted</label>
              <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="ask_submitter" disabled={!c.submitter_email} /> Email the reason to the reporter when asking for clarification</label>
              <div className="row-actions" style={{ flexWrap: "wrap" }}>
                <button className="btn-a sm" name="op" value="accept" data-confirm={c.kind === "closed" ? "Accept? The listing is archived as closed (not deleted)." : field ? `Accept and update ${field.replace("details.", "")} on the listing?` : "Accept? Nothing is changed automatically for this type; edit the listing afterwards."}>Accept{field || c.kind === "closed" ? " and apply" : ""}</button>
                <button className="btn-a ghost sm" name="op" value="clarify">Ask for clarification</button>
                <button className="btn-a ghost sm" name="op" value="reject">Reject</button>
                <button className="btn-a ghost sm" name="op" value="escalate">Escalate</button>
              </div>
              <p className="small muted">Accepting a field correction updates the listing, records the old value in history and protects the field from being overwritten by a WordPress re-import.</p>
            </form>
          ) : null}
        </>
      )}
      <h3 style={{ marginTop: 12 }}>History</h3>
      <RecordTimeline type="correction" id={id} />
    </aside>
  );
}
