import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { ago, day, when, money, maskEmail, phpPairs } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { Checklist } from "@/components/admin/Messages";
import { RecordTimeline } from "@/components/admin/Timeline";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { DIR_LABEL, TAB_OF, type Dir } from "@/lib/admin/directory";
import { decide, toggleCheck } from "../inbox/actions";

type SP = Record<string, string | undefined>;
const BASE = "/manage/directory/";
const PER = 25;
const STATUS: Record<string, [string, string]> = { pending: ["Waiting", "warn"], needs_evidence: ["Needs evidence", "warn"], approved: ["Approved", "ok"], rejected: ["Rejected", "muted"], withdrawn: ["Withdrawn", "muted"] };

export async function Claims({ sp }: { sp: SP }) {
  const page = pageNum(sp.page);
  const st = ["open", "approved", "rejected", "all"].includes(sp.cst ?? "") ? sp.cst! : "open";
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const rows = (await sql`select c.id, c.status, c.kind, c.received_at, c.fee, c.email_confirmed_at, c.evidence_file, l.wp_id, l.name listing, l.directory::text dir, l.owner_wp_user, u.name claimant,
      (select count(*)::int from listing_claims o where o.listing_wp_id = c.listing_wp_id and o.id <> c.id and o.status in ('pending','needs_evidence')) competing,
      exists (select 1 from payments p where p.product_type = 'claim' and p.order_ref = c.wp_id::text and p.paid_at is not null) paid, coalesce(a.disputed, false) disputed
    from listing_claims c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.user_id left join listing_admin a on a.wp_id = c.listing_wp_id
    where (${st} = 'all' or (${st} = 'open' and c.status in ('pending','needs_evidence')) or c.status = ${st})
      and (${q} = '' or l.name ilike ${like} or u.name ilike ${like})
    order by (c.status in ('pending','needs_evidence')) desc, c.received_at asc limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; status: string; kind: string; received_at: string; fee: string | null; email_confirmed_at: string | null; evidence_file: string; wp_id: number | null; listing: string | null; dir: Dir | null; owner_wp_user: number | null; claimant: string | null; competing: number; paid: boolean; disputed: boolean }[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="claims" />
        <input type="search" name="q" defaultValue={q} placeholder="Search listing or claimant" aria-label="Search claims" />
        <select name="cst" defaultValue={st} aria-label="Claim status"><option value="open">Open</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All</option></select>
        <button className="btn-a ghost">Apply</button>
      </form>
      <p className="small muted">Oldest first. Approving here runs the same atomic check as the Approval Inbox: it never replaces a different owner, and payment alone never grants ownership.</p>
      {shown.length === 0 ? <div className="empty"><b>No claims {st === "open" ? "waiting" : "match"}.</b>New ownership claims from the site appear here and in the Approval Inbox.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Listing</th><th>Claimant</th><th>Evidence</th><th>Payment</th><th>Status</th><th>Received</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.id} className={sp.open === String(c.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(c.id) })} dangerouslySetInnerHTML={{ __html: c.listing ?? `Listing #${c.wp_id}` }} />
                <span className="sub">{c.dir ? DIR_LABEL[c.dir] : ""}{c.owner_wp_user ? " · already has an owner" : " · unclaimed"}{c.competing ? ` · ${c.competing} competing claim${c.competing > 1 ? "s" : ""}` : ""}{c.disputed ? " · disputed" : ""}</span></td>
              <td>{c.claimant ?? "Unknown member"}<span className="sub">{c.kind} claim</span></td>
              <td className="small">{c.evidence_file ? "File uploaded" : "Text only"}{c.email_confirmed_at ? <span className="sub t-ok">Email matches listing</span> : null}</td>
              <td className="small">{c.paid ? "Paid" : c.fee ? <span className="t-warn">Not received</span> : "None due"}</td>
              <td><span className={`pill ${STATUS[c.status]?.[1] ?? "muted"}`}>{STATUS[c.status]?.[0] ?? c.status}</span></td>
              <td className="small">{ago(c.received_at)}</td>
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

export async function ClaimPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [c] = (await sql`select c.*, l.name listing, l.path, l.directory::text dir, l.owner_wp_user, l.phone listing_phone, l.city, l.country, u.name claimant, u.email, u.id uid, ou.name current_owner, ou.id current_owner_id,
      coalesce(a.disputed, false) disputed, a.dispute_note
    from listing_claims c left join listings l on l.wp_id = c.listing_wp_id left join "user" u on u.id = c.user_id left join "user" ou on ou."wpUserId" = l.owner_wp_user
    left join listing_admin a on a.wp_id = c.listing_wp_id where c.id = ${id}`) as Record<string, unknown>[];
  if (!c) return <aside className="panel drawer"><div className="empty"><b>Claim not found.</b><a href={close}>Close</a></div></aside>;
  const [checks, pay, others, w] = await Promise.all([
    checksFor("claim", id),
    sql`select amount_minor, currency, paid_at, refund_state from payments where product_type = 'claim' and order_ref = ${String(c.wp_id ?? "")}` as unknown as Promise<{ amount_minor: number; currency: string; paid_at: string | null; refund_state: string }[]>,
    sql`select c.id, c.status, c.received_at, u.name from listing_claims c left join "user" u on u.id = c.user_id where c.listing_wp_id = ${Number(c.listing_wp_id ?? 0)} and c.id <> ${id} order by c.received_at` as unknown as Promise<{ id: number; status: string; received_at: string; name: string | null }[]>,
    sql`select version from admin_work where object_type = 'claim' and object_id = ${id}` as unknown as Promise<{ version: number }[]>,
  ]);
  const here = link(BASE, sp, {});
  const H = () => <><input type="hidden" name="type" value="claim" /><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="version" value={w[0]?.version ?? 0} /></>;
  const seeEvidence = can(staff, "directory.claims");
  const pii = can(staff, "members.pii");
  const ev = phpPairs(String((c.evidence as { raw?: string } | null)?.raw ?? ""));
  const open = ["pending", "needs_evidence"].includes(String(c.status));
  const conflict = c.owner_wp_user && c.current_owner_id !== c.uid;
  const missing = missingRequired(checks);
  const dir = (c.dir ?? "business") as Dir;

  return (
    <aside className="panel drawer" aria-label="Claim details">
      <div className="drawer-h"><div style={{ minWidth: 0 }}>
        <div className="muted small">Claim #{id} · {String(c.kind)} · received {when(String(c.received_at))}</div>
        <h2 dangerouslySetInnerHTML={{ __html: String(c.listing ?? `Listing #${c.listing_wp_id}`) }} />
        <div className="states"><span className={`pill ${STATUS[String(c.status)]?.[1] ?? "muted"}`}>{STATUS[String(c.status)]?.[0]}</span>{c.disputed ? <span className="pill warn">Ownership disputed</span> : null}</div>
      </div><div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      {c.listing_wp_id ? <div className="row-actions" style={{ marginTop: 0 }}><a className="btn-a ghost sm" href={link(BASE, {}, { tab: TAB_OF[dir], open: String(c.listing_wp_id), ltab: "ownership" })}>Open listing</a></div> : null}
      {conflict ? <p className="banner warn small">This listing already belongs to {String(c.current_owner ?? `WordPress user #${c.owner_wp_user}`)}. Approving will fail; transfer ownership from the listing instead if the evidence supports it.</p> : null}
      <dl className="kv">
        <dt>Claimant</dt><dd>{c.uid ? <a href={`/manage/members/?open=${c.uid}`}>{String(c.claimant)}</a> : "Unknown member"}{c.email ? <span className="muted"> · {pii ? String(c.email) : maskEmail(String(c.email))}</span> : null}</dd>
        <dt>Current owner</dt><dd>{c.current_owner ? String(c.current_owner) : c.owner_wp_user ? `WordPress user #${c.owner_wp_user}` : "Unclaimed"}</dd>
        <dt>Listing</dt><dd>{[c.city, c.country].filter(Boolean).join(", ")}{c.listing_phone ? ` · ${String(c.listing_phone)}` : ""} · {DIR_LABEL[dir]}</dd>
        <dt>Email check</dt><dd>{c.email_confirmed_at ? `Matches the listing's email (${day(String(c.email_confirmed_at))})` : "Not confirmed"}</dd>
        <dt>Payment</dt><dd>{pay[0]?.paid_at ? `${money(pay[0].amount_minor, pay[0].currency)} paid ${day(pay[0].paid_at)}${pay[0].refund_state !== "none" ? ` · refund ${pay[0].refund_state}` : ""}` : c.fee ? `$${String(c.fee)} fee not received` : dir === "business" ? "None due" : "Free (community listing)"} <span className="muted">· payment never establishes ownership</span></dd>
        <dt>Competing claims</dt><dd>{others.length ? others.map((o) => <div key={o.id}><a href={link(BASE, sp, { open: String(o.id) })}>#{o.id}</a> {o.name ?? "Member"} · {o.status.replace("_", " ")} · {day(o.received_at)}</div>) : "None"}</dd>
        {c.decision_reason ? <><dt>Last decision</dt><dd>{String(c.decision_reason)}</dd></> : null}
      </dl>
      <h3>Evidence</h3>
      {seeEvidence ? (
        <>
          {ev.length ? <dl className="kv">{ev.map(([k, v]) => <><dt key={k}>{k[0]!.toUpperCase() + k.slice(1)}</dt><dd key={`${k}v`}>{v || "—"}</dd></>)}</dl> : <p className="muted small">No written evidence.</p>}
          <p className="small">{c.evidence_file ? <>A file was uploaded on WordPress ({String(c.evidence_file).split("/").pop()}). <span className="muted">It isn&apos;t copied to the new site because private file storage isn&apos;t connected yet; open it from WordPress.</span></> : <span className="muted">No file uploaded.</span>}</p>
        </>
      ) : <p className="small muted">Evidence is visible to staff with the claims permission only.</p>}
      {checks.length > 0 && <><h3>Review checklist</h3><Checklist checks={checks} action={toggleCheck} hidden={<H />} disabled={!open} /></>}
      {can(staff, "directory.claims") && (
        <form action={decide} style={{ marginTop: 12 }} data-warn><H />
          <div className="field"><label htmlFor="creason">Reason <span className="muted">(recorded; needed to reject)</span></label><input id="creason" name="reason" maxLength={1000} /></div>
          <div className="field"><label htmlFor="cmsg">Message to the claimant <span className="muted">(needed to ask for more evidence)</span></label><textarea id="cmsg" name="message" maxLength={4000} style={{ minHeight: 60 }} /></div>
          <div className="field note-mode"><label htmlFor="cint">Internal note <span className="muted">(never sent)</span></label><textarea id="cint" name="internal" maxLength={5000} style={{ minHeight: 50 }} /></div>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            {open ? <>
              <button className="btn-a sm" name="decision" value="approve" disabled={missing.length > 0 || Boolean(conflict)} data-confirm="Approve this claim? The claimant becomes the owner and ownership is marked verified.">Approve claim</button>
              <button className="btn-a ghost sm" name="decision" value="changes">Request more evidence</button>
              <button className="btn-a ghost sm" name="decision" value="reject" data-confirm="Reject this claim?">Reject claim</button>
            </> : <button className="btn-a ghost sm" name="decision" value="reopen">Reopen</button>}
          </div>
          {open && missing.length > 0 && <p className="small t-warn">Complete first: {missing.map((m) => m.label).join("; ")}.</p>}
          <p className="small muted">Approval rechecks the owner inside one database statement, so two approvals at once can&apos;t both succeed. A rejected or approved claim is kept, not deleted.</p>
        </form>
      )}
      <h3 style={{ marginTop: 12 }}>History</h3>
      <RecordTimeline type="claim" id={id} />
    </aside>
  );
}
