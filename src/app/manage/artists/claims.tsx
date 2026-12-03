import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, dueLabel, initials } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, CLAIM_LABEL, REL_LABEL } from "@/lib/admin/artists";
import { createClaim, decideClaim, transferRepresentation } from "./actions";

type SP = Record<string, string | undefined>;
const PER = 25;
const OPEN = ["submitted", "needs_info", "disputed"];
const Due = ({ d }: { d: string | null }) => { const x = dueLabel(d); return <span className={`pill ${x.tone}`}>{x.text}</span>; };
const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
type Claim = { id: number; artist_id: number; artist: string; portrait_url: string; claimant_id: string; claimant: string; username: string | null; relationship: string; status: string; due_at: string | null; created_at: string; assignee: string | null };

/** Representative claims. Payment is never evidence; evidence is private to staff who can review claims. */
export async function Claims({ sp, staff }: { sp: SP; staff: Staff }) {
  if (!can(staff, "artists.claims")) return <div className="empty"><b>Claims need the Review Artist Claims permission.</b>Ask an owner to grant it under Settings → Team &amp; roles.</div>;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const status = sp.status === "all" || Object.keys(CLAIM_LABEL).includes(sp.status ?? "") ? sp.status! : "open";
  const rel = Object.keys(REL_LABEL).includes(sp.rel ?? "") ? sp.rel! : "";
  const artist = /^\d{1,12}$/.test(sp.artist ?? "") ? sp.artist! : "";
  const rows = (await sql`select c.id, c.artist_id, p.name artist, p.portrait_url, c.claimant_id, u.name claimant, u.username, c.relationship, c.status, c.due_at, c.created_at, a.name assignee
    from artist_claims c join artist_profiles p on p.id = c.artist_id join "user" u on u.id = c.claimant_id left join "user" a on a.id = c.assignee_id
    where (${status} = 'all' or (${status} = 'open' and c.status = any(${OPEN})) or c.status = ${status}) and (${rel} = '' or c.relationship = ${rel}) and (${artist} = '' or c.artist_id::text = ${artist})
      and (${q} = '' or p.name ilike ${like} or u.name ilike ${like} or coalesce(u.username, '') ilike ${like} or c.id::text = ${q})
    order by (c.status = 'disputed') desc, c.due_at nulls last, c.created_at limit ${PER + 1} offset ${(page - 1) * PER}`) as Claim[];
  const shown = rows.slice(0, PER);
  const here = link(BASE, sp);
  return (
    <>
      <form className="filters" method="get">
        <input type="hidden" name="tab" value="claims" />
        <input type="search" name="q" defaultValue={q} placeholder="Artist, claimant or claim ID" aria-label="Search claims" />
        <select name="status" defaultValue={status} aria-label="Status"><option value="open">Open (submitted, evidence requested, disputed)</option><option value="all">All statuses</option>{Object.entries(CLAIM_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="rel" defaultValue={rel} aria-label="Relationship"><option value="">Any relationship</option>{Object.entries(REL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {artist && <input type="hidden" name="artist" value={artist} />}
        <button className="btn-a ghost">Apply</button>
        {(q || rel || artist || status !== "open") && <a className="btn-a ghost" href={link(BASE, {}, { tab: "claims" })}>Clear</a>}
      </form>
      <details className="more" style={{ margin: "4px 0 10px" }}><summary>Record a claim received by email or phone</summary>
        <form action={createClaim}><input type="hidden" name="return" value={here} />
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="cc-a">Artist ID</label><input id="cc-a" name="artist" inputMode="numeric" required defaultValue={artist} /></div>
            <div className="field"><label htmlFor="cc-m">Claimant&apos;s member email or username</label><input id="cc-m" name="member" required maxLength={120} /><span className="hint">The claimant needs a member account.</span></div>
            <div className="field"><label htmlFor="cc-r">Relationship to the artist</label><select id="cc-r" name="relationship" required defaultValue=""><option value="" disabled>Choose…</option>{Object.entries(REL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div className="field"><label htmlFor="cc-p">Payment reference <span className="muted">(optional)</span></label><input id="cc-p" name="payment_ref" maxLength={120} /><span className="hint">For context only. Payment is not proof of representation.</span></div>
          </div>
          <div className="field"><label htmlFor="cc-e">Evidence</label><textarea id="cc-e" name="evidence" required minLength={10} maxLength={4000} placeholder="For example: a message from the artist's verified Instagram, a management contract, label confirmation" style={{ minHeight: 70 }} /></div>
          <button className="btn-a sm">Record claim</button>
        </form>
      </details>
      {shown.length === 0 ? <div className="empty"><b>{status === "open" && !q && !rel ? "No open artist claims." : "No claims match these filters."}</b>Claims arrive here and in the Approval Inbox.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Artist</th><th>Claimant</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.id} className={sp.open === String(c.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(c.id) })}>{c.artist}</a><span className="sub">Claim #{c.id} · {day(c.created_at)}</span></td>
              <td><span className="avatar sm" aria-hidden="true">{initials(c.claimant)}</span> {c.claimant}<span className="sub">{REL_LABEL[c.relationship]}{c.username ? ` · @${c.username}` : ""}</span></td>
              <td className="nowrap">{OPEN.includes(c.status) ? <Due d={c.due_at} /> : "—"}</td>
              <td><Pill v={CLAIM_LABEL[c.status]} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Showing {shown.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown.length}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

export async function ClaimPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  if (!can(staff, "artists.claims")) return null;
  const [c] = (await sql`select c.*, p.name artist, p.portrait_url, p.rep_user_id, p.rep_verified_at, p.rep_relationship, r.name rep_name, u.name claimant, u.username, u."createdAt" joined, d.name decided_name
    from artist_claims c join artist_profiles p on p.id = c.artist_id join "user" u on u.id = c.claimant_id left join "user" r on r.id = p.rep_user_id left join "user" d on d.id = c.decided_by
    where c.id = ${id}`) as (Claim & { evidence: string; payment_ref: string; decision_reason: string; decided_at: string | null; decided_name: string | null; rep_user_id: string | null; rep_verified_at: string | null; rep_relationship: string; rep_name: string | null; joined: string | null })[];
  if (!c) return <aside className="panel drawer"><div className="empty"><b>Claim not found.</b><a href={close}>Close</a></div></aside>;
  const others = (await sql`select c.id, c.status, u.name from artist_claims c join "user" u on u.id = c.claimant_id where c.artist_id = ${c.artist_id} and c.id <> ${c.id} order by c.created_at desc limit 10`) as { id: number; status: string; name: string }[];
  const isOpen = OPEN.includes(c.status);
  const conflict = Boolean(c.rep_user_id && c.rep_user_id !== c.claimant_id);
  const here = link(BASE, sp);
  const H = () => <><input type="hidden" name="claim" value={c.id} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Claim details">
      <div className="drawer-h">
        {c.portrait_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.portrait_url} alt="" width={56} height={56} style={{ borderRadius: "50%", objectFit: "cover" }} /> : <span className="thumb" style={{ width: 56, height: 56, borderRadius: "50%" }}><Icon name="shield" /></span>}
        <div style={{ minWidth: 0 }}>
          <div className="muted small">Ownership claim #{c.id}</div>
          <h2>{c.artist}</h2>
          <div className="muted small">Claimed by {c.claimant} as {REL_LABEL[c.relationship]?.toLowerCase()} · {when(c.created_at)}</div>
          <div className="states"><Pill v={CLAIM_LABEL[c.status]} />{isOpen && <Due d={c.due_at} />}</div>
        </div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      {conflict && <div className="banner bad small"><Icon name="alert" size={16} /> <span>{c.artist} already has a verified representative ({c.rep_name ?? "a member"}, {REL_LABEL[c.rep_relationship]?.toLowerCase() ?? "representative"}). Approving needs the transfer workflow below, and the current representative is told.</span></div>}
      <dl className="kv">
        <dt>Artist</dt><dd><a href={link(BASE, {}, { open: String(c.artist_id) })}>Profile #{c.artist_id}</a></dd>
        <dt>Claimant</dt><dd>{c.claimant}{c.username ? ` · @${c.username}` : ""}{c.joined ? <span className="sub">Member since {day(c.joined)}</span> : null}</dd>
        <dt>Relationship</dt><dd>{REL_LABEL[c.relationship]}</dd>
        <dt>Evidence</dt><dd style={{ whiteSpace: "pre-wrap" }}>{c.evidence || <span className="muted">None supplied</span>}<span className="sub">Private to staff who review claims.</span></dd>
        <dt>Payment</dt><dd>{c.payment_ref || "None recorded"}<span className="sub">Payment is not proof of representation.</span></dd>
        {c.decided_at && <><dt>Decision</dt><dd>{CLAIM_LABEL[c.status]?.[0]} by {c.decided_name ?? "staff"} · {when(c.decided_at)}{c.decision_reason ? <span className="sub">{c.decision_reason}</span> : null}</dd></>}
        {!c.decided_at && c.decision_reason && <><dt>Note</dt><dd>{c.decision_reason}</dd></>}
      </dl>
      <h3>Review checklist</h3>
      <ul className="small" style={{ paddingLeft: 18, marginTop: 0 }}>
        <li>The evidence comes from the artist&apos;s verified channels or a signed agreement, not from a payment.</li>
        <li>The claimed relationship matches what the evidence shows.</li>
        <li>No other claim or existing representative conflicts{others.some((o) => OPEN.includes(o.status)) ? " (there are other open claims below)" : ""}.</li>
      </ul>
      {isOpen && !conflict && (
        <form action={decideClaim}><H />
          <div className="field"><label htmlFor="cd-r">Reason <span className="muted">(required to request evidence, reject or escalate; shared with the claimant)</span></label><textarea id="cd-r" name="reason" maxLength={1000} style={{ minHeight: 60 }} /></div>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            <button className="btn-a sm" name="decision" value="approve" data-confirm="Approve this claim and make the claimant the verified representative?">Approve</button>
            <button className="btn-a ghost sm" name="decision" value="changes">Request evidence</button>
            <button className="btn-a ghost sm" name="decision" value="reject">Reject</button>
            {c.status !== "disputed" && <button className="btn-a ghost sm" name="decision" value="escalate">Mark disputed</button>}
          </div>
        </form>
      )}
      {isOpen && conflict && (
        <>
          <form action={decideClaim}><H />
            <div className="field"><label htmlFor="cd-r2">Reason <span className="muted">(shared with the claimant)</span></label><textarea id="cd-r2" name="reason" maxLength={1000} style={{ minHeight: 50 }} /></div>
            <div className="row-actions"><button className="btn-a ghost sm" name="decision" value="changes">Request evidence</button><button className="btn-a ghost sm" name="decision" value="reject">Reject</button></div>
          </form>
          <details className="more"><summary>Transfer representation to this claimant</summary>
            <form action={transferRepresentation}><H />
              <p className="small muted">Replaces the current verified representative. Use only with strong evidence, for example the artist confirming from their verified account. The current representative gets a message.</p>
              <div className="field"><label htmlFor="ct-r">Why is representation changing?</label><textarea id="ct-r" name="reason" required minLength={10} maxLength={1000} style={{ minHeight: 60 }} /></div>
              <label className="check"><input type="checkbox" name="confirm" /> I&apos;ve checked the evidence and want to transfer representation</label>
              <button className="btn-a wine sm">Transfer</button>
            </form></details>
        </>
      )}
      {!isOpen && c.status !== "approved" && (
        <form action={decideClaim}><H /><input type="hidden" name="decision" value="reopen" /><input type="hidden" name="reason" value="Reopened for review" /><button className="btn-a ghost sm">Reopen</button></form>
      )}
      {others.length > 0 && <><h3>Other claims on this artist</h3><ul className="list">{others.map((o) => <li key={o.id}><span className="grow"><a href={link(BASE, sp, { open: String(o.id) })}><b>{o.name}</b></a><span>Claim #{o.id}</span></span><Pill v={CLAIM_LABEL[o.status]} /></li>)}</ul></>}
      <h3>History</h3>
      <RecordTimeline type="artist" id={String(c.artist_id)} />
    </aside>
  );
}
