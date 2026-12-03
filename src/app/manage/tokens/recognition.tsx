import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when, initials } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { Checklist } from "@/components/admin/Messages";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { BASE, RECOG_CATS, RECOG_REASONS, DEST, REVIEW, PUBLICATION, kindLabel } from "@/lib/admin/tokens";
import { toggleCheck } from "../inbox/actions";
import { createRecognition, decideRecognition, updateRecognition } from "./actions";
import { type SP, PER, Pill, Pager, MemberTokens, Notes, Close } from "./ui";

type Row = { id: number; title: string; category: string; reason_key: string; message: string; context: string; visibility: string; show_sender: boolean; destination: string; token_cost: number; funding: string;
  debit_entry_id: number | null; review: string; publication: string; flagged: boolean; flag_reason: string; decision_reason: string; attribution: string; version: number; created_at: string; published_at: string | null;
  to_user_id: string | null; recipient: string; from_user_id: string | null; sender: string | null; reviewer: string | null; debit_amount: number | null; debit_at: string | null };
const COLS = sql`r.*, coalesce(t.name, r.to_name) recipient, f.name sender, v.name reviewer, l.amount debit_amount, l.created_at debit_at`;
const FROM = sql`recognitions r left join "user" t on t.id = r.to_user_id left join "user" f on f.id = r.from_user_id left join "user" v on v.id = r.reviewer_id left join token_ledger l on l.id = r.debit_entry_id`;
const title = (r: Row) => r.title || RECOG_REASONS[r.reason_key] || RECOG_CATS[r.category] || "Recognition";
const senderName = (r: Row) => r.sender ?? (r.attribution === "team" ? "Tokunbo team" : "Staff");

export async function Recognitions({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const rv = sp.rv === "open" || Object.keys(REVIEW).includes(sp.rv ?? "") ? sp.rv! : "";
  const pub = Object.keys(PUBLICATION).includes(sp.pub ?? "") ? sp.pub! : "";
  const cat = RECOG_CATS[sp.cat ?? ""] ? sp.cat! : "";
  const flagged = sp.flag === "1";
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : ""; const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : "";
  const reviewer = sp.reviewer === "me" ? staff.id : sp.reviewer === "none" ? "none" : "";
  const sort = sp.sort === "oldest" ? sql`r.created_at asc` : sp.sort === "cost" ? sql`r.token_cost desc, r.created_at desc` : sql`r.created_at desc`;
  const rows = (await sql`select ${COLS} from ${FROM}
    where (${q} = '' or r.id::text = ${q.replace(/^REC-/i, "")} or coalesce(t.name, r.to_name) ilike ${like} or coalesce(f.name, '') ilike ${like} or r.message ilike ${like} or r.title ilike ${like})
      and (${rv} = '' or (${rv} = 'open' and r.review in ('submitted','in_review')) or r.review = ${rv}) and (${pub} = '' or r.publication = ${pub}) and (${cat} = '' or r.category = ${cat})
      and (not ${flagged} or r.flagged) and (${from} = '' or r.created_at >= ${from || "1970-01-01"}::date) and (${to} = '' or r.created_at < ${to || "1970-01-01"}::date + 1)
      and (${reviewer} = '' or (${reviewer} = 'none' and r.reviewer_id is null) or r.reviewer_id = ${reviewer})
    order by ${sort} limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
  const shown = rows.slice(0, PER);
  const any = q || rv || pub || cat || flagged || from || to || reviewer;
  return (
    <>
      <form className="filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="ID, member or message" aria-label="Search recognition" />
        <select name="rv" defaultValue={rv} aria-label="Review status"><option value="">Any review status</option><option value="open">Needs review</option>{Object.entries(REVIEW).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="pub" defaultValue={pub} aria-label="Publication"><option value="">Any publication</option>{Object.entries(PUBLICATION).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="cat" defaultValue={cat} aria-label="Category"><option value="">Any category</option>{Object.entries(RECOG_CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="reviewer" defaultValue={sp.reviewer ?? ""} aria-label="Reviewer"><option value="">Any reviewer</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></select>
        <input type="date" name="from" defaultValue={from} aria-label="Submitted from" />
        <input type="date" name="to" defaultValue={to} aria-label="Submitted to" />
        <label className="check"><input type="checkbox" name="flag" value="1" defaultChecked={flagged} /> Flagged only</label>
        <select name="sort" defaultValue={sp.sort ?? ""} aria-label="Sort"><option value="">Newest first</option><option value="oldest">Oldest first</option><option value="cost">Highest token cost</option></select>
        <button className="btn-a ghost">Apply</button>
        {any && <a className="btn-a ghost" href={BASE}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{any ? "No recognition matches these filters." : "No recognition records yet."}</b>{any ? "" : "Member recognition still happens on WordPress. Use Create recognition to add one from the team."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Recognition</th><th>Submitted by</th><th className="num">Tokens</th><th>Status</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(r.id), new: undefined })}>{title(r)}</a><span className="sub">REC-{r.id} · for {r.recipient} · {RECOG_CATS[r.category] ?? r.category}{r.reviewer ? ` · ${r.reviewer}` : ""}</span></td>
              <td>{senderName(r)}<span className="sub">{day(r.created_at)}</span></td>
              <td className="num">{r.token_cost ? r.token_cost : "—"}<span className="sub">{r.token_cost ? (r.debit_entry_id ? "Debit posted" : "Not debited") : r.funding === "staff" ? "Staff, free" : ""}</span></td>
              <td>{r.flagged ? <span className="pill bad">Flagged</span> : <Pill v={REVIEW[r.review]} />}<span className="sub">{PUBLICATION[r.publication]?.[0]}</span></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager sp={sp} page={page} shown={shown.length} more={rows.length > PER} />
      {can(staff, "tokens.export") && <p className="small"><a href={`${BASE}export/?what=recognition`}><Icon name="upload" size={14} /> Export recognition (CSV)</a></p>}
    </>
  );
}

export async function RecognitionPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [r] = (await sql`select ${COLS} from ${FROM} where r.id = ${id}`) as Row[];
  if (!r) return <aside className="panel drawer"><div className="empty"><b>That recognition doesn&apos;t exist or was removed.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const ptab = ["overview", "tokens", "activity"].includes(sp.ptab ?? "") ? sp.ptab! : "overview";
  const checks = await checksFor("recognition", String(r.id));
  const missing = missingRequired(checks);
  const canReview = can(staff, "recognition.review"); const canPub = can(staff, "recognition.publish");
  const decided = ["approved", "rejected"].includes(r.review);
  const redemption = (await sql`select id, state, refund_state from token_redemptions where related_type = 'recognition' and related_id = ${String(r.id)} limit 1`) as { id: number; state: string; refund_state: string }[];
  const H = () => <><input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Recognition details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">REC-{r.id} · {r.attribution === "member" ? "Member recognition" : "Team recognition"}</div>
          <h2>{title(r)}</h2>
          <div className="states"><Pill v={REVIEW[r.review]} /><Pill v={PUBLICATION[r.publication]} />
            {r.token_cost > 0 ? <span className={`pill ${r.debit_entry_id ? "ok" : "bad"}`}>Token debit: {r.debit_entry_id ? "Posted" : "Missing"}</span> : <span className="pill muted">No token cost</span>}
            {r.flagged && <span className="pill bad">Flagged</span>}</div>
        </div>
        <Close href={close} />
      </div>
      <nav className="tabs" aria-label="Recognition panel">{[["overview", "Overview"], ["tokens", "Tokens"], ["activity", "Activity"]].map(([k, l]) => <a key={k} href={link(BASE, sp, { ptab: k === "overview" ? undefined : k })} aria-current={ptab === k ? "page" : undefined}>{l}</a>)}</nav>
      {ptab === "overview" && (
        <>
          <div className="grid g2" style={{ gap: 10, margin: "10px 0" }}>
            <div className="small"><span className="muted">From</span><br /><span className="avatar sm" aria-hidden="true">{initials(senderName(r))}</span> <b>{senderName(r)}</b>{!r.show_sender && <span className="sub">Asked not to be named publicly</span>}</div>
            <div className="small"><span className="muted">Recognizing</span><br /><span className="avatar sm" aria-hidden="true">{initials(r.recipient)}</span> <b>{r.to_user_id ? <a href={`/manage/members/?open=${encodeURIComponent(r.to_user_id)}`}>{r.recipient}</a> : r.recipient}</b>{!r.to_user_id && <span className="sub">Not a member yet</span>}</div>
          </div>
          <blockquote className="quote" style={{ whiteSpace: "pre-wrap" }}>{r.message}</blockquote>
          <dl className="kv">
            <dt>Category</dt><dd>{RECOG_CATS[r.category] ?? r.category}{r.reason_key ? ` · ${RECOG_REASONS[r.reason_key] ?? r.reason_key}` : ""}</dd>
            <dt>Submitted</dt><dd>{when(r.created_at)}</dd>
            <dt>Visibility</dt><dd>{r.visibility === "public" ? "Public" : r.visibility === "members" ? "Members only" : "Private (recipient only)"} · sender {r.show_sender ? "named" : "not named"}</dd>
            <dt>Destination</dt><dd>{DEST[r.destination] ?? r.destination}</dd>
            {r.context && <><dt>Context</dt><dd style={{ whiteSpace: "pre-wrap" }}>{r.context}</dd></>}
            <dt>Reviewer</dt><dd>{r.reviewer ?? "Unassigned"}</dd>
            {r.flagged && <><dt>Flag</dt><dd>{r.flag_reason}</dd></>}
            {r.decision_reason && <><dt>Decision note</dt><dd>{r.decision_reason}</dd></>}
          </dl>
          <h3>Publication checklist</h3>
          <Checklist checks={checks} action={toggleCheck} hidden={<><input type="hidden" name="type" value="recognition" /><input type="hidden" name="id" value={r.id} /><input type="hidden" name="return" value={here} /></>} disabled={!canReview || decided} />
          {canReview && (
            decided ? (
              <form action={decideRecognition}><H />
                <div className="field"><label htmlFor="rr">Reason for reopening</label><input id="rr" name="reason" maxLength={2000} /></div>
                <button className="btn-a ghost sm" name="decision" value="reopen">Reopen review</button></form>
            ) : (
              <form action={decideRecognition}><H />
                <div className="field"><label htmlFor="rd">Decision note <span className="muted">(required to reject or request changes)</span></label><textarea id="rd" name="reason" maxLength={2000} style={{ minHeight: 60 }} placeholder="Explain your decision or requested changes" /></div>
                <div className="row-actions" style={{ flexWrap: "wrap" }}>
                  <button className="btn-a sm" name="decision" value="approve" disabled={missing.length > 0} title={missing.length ? `Complete first: ${missing.map((c) => c.label).join("; ")}` : undefined}>Approve recognition</button>
                  <button className="btn-a wine sm" name="decision" value="changes">Request changes</button>
                  <button className="btn-a ghost sm" name="decision" value="reject" data-confirm="Reject this recognition? The reason is kept.">Reject</button>
                </div>
                {missing.length > 0 && <p className="small t-warn">Approval unlocks when the required checks are complete: {missing.map((c) => c.label).join("; ")}.</p>}
              </form>
            )
          )}
          {canPub && (
            <div className="row-actions" style={{ flexWrap: "wrap", marginTop: 10 }}>
              {r.publication !== "published" ? (
                <form action={updateRecognition}><H /><input type="hidden" name="op" value="publish" />
                  <button className="btn-a sm" disabled={r.review !== "approved" || r.visibility === "private" || r.destination === "none" || r.flagged}
                    title={r.review !== "approved" ? "Approve it first" : r.visibility === "private" || r.destination === "none" ? "Private recognitions aren't published" : r.flagged ? "Clear the flag first" : undefined}>Publish</button></form>
              ) : (
                <details className="more"><summary>Unpublish</summary><form action={updateRecognition}><H /><input type="hidden" name="op" value="unpublish" /><input name="reason" required minLength={5} placeholder="Reason (required)" aria-label="Reason" /> <button className="btn-a ghost sm">Unpublish</button></form></details>
              )}
              {r.review !== "approved" && r.publication !== "published" && <span className="small muted">Publishing needs approval first. A token payment never publishes on its own.</span>}
            </div>
          )}
          {canReview && (
            <>
              <details className="more"><summary>Assign reviewer</summary><form action={updateRecognition}><H /><input type="hidden" name="op" value="assign" /><input name="reviewer" required placeholder="Email or username" aria-label="Reviewer" /> <button className="btn-a ghost sm">Assign</button></form></details>
              <details className="more"><summary>{r.flagged ? "Clear flag" : "Flag for a closer look"}</summary><form action={updateRecognition}><H /><input type="hidden" name="op" value={r.flagged ? "unflag" : "flag"} />{!r.flagged && <input name="reason" required minLength={5} placeholder="Why?" aria-label="Flag reason" />} <button className="btn-a ghost sm">{r.flagged ? "Clear flag" : "Flag"}</button></form></details>
            </>
          )}
        </>
      )}
      {ptab === "tokens" && (
        <>
          <h3>Linked token transaction</h3>
          {r.token_cost > 0 ? (
            r.debit_entry_id ? <dl className="kv"><dt>Debit</dt><dd><a href={link(BASE, {}, { tab: "ledger", open: String(r.debit_entry_id) })}>#{r.debit_entry_id}</a> · {Math.abs(r.debit_amount ?? 0)} tokens from {senderName(r)} · {when(r.debit_at)}</dd>
              {redemption[0] && <><dt>Redemption</dt><dd><a href={link(BASE, {}, { tab: "redemptions", open: String(redemption[0].id) })}>#{redemption[0].id}</a> · {redemption[0].state.replace(/_/g, " ")} · refund {redemption[0].refund_state}</dd></>}</dl>
              : <div className="banner bad small">This recognition has a {r.token_cost}-token cost but no debit in the ledger. Don&apos;t approve it until the sender pays.</div>
          ) : <p className="small muted">{r.funding === "staff" ? "Created by the team: no member tokens were charged." : "No token cost."}</p>}
          <p className="small muted">Receiving a recognition earns the recipient tokens only under the &quot;{kindLabel("recognised")}&quot; rule, when the earning engine applies it. Approving here doesn&apos;t post anything.</p>
          {r.to_user_id && <MemberTokens uid={r.to_user_id} name={r.recipient} />}
        </>
      )}
      {ptab === "activity" && <><h3>Activity</h3><Notes type="recognition" id={r.id} here={here} /></>}
    </aside>
  );
}

/** Staff-created recognition, with a preview of the public presentation before it's saved. */
export function CreateRecognition({ sp }: { sp: SP }) {
  const close = link(BASE, sp, { new: undefined, preview: undefined });
  const v = (k: string) => (sp[k] ?? "").slice(0, 1200);
  const preview = sp.preview === "1";
  return (
    <aside className="panel drawer" aria-label="Create recognition">
      <div className="drawer-h"><div><div className="muted small">Recognition &amp; Tokens</div><h2>Create recognition</h2></div><Close href={close} /></div>
      <div className="banner info small"><Icon name="alert" size={16} /> <span>Team recognition costs no tokens and never debits a member. It starts in review, and publishing is a separate step after approval.</span></div>
      {preview && v("message") && (
        <div className="panel" style={{ boxShadow: "none", borderStyle: "dashed", margin: "10px 0" }}>
          <div className="muted small">Preview · {DEST[v("destination") || "wall"]}{v("visibility") === "private" ? " · private (not published)" : ""}</div>
          <h3 style={{ margin: "4px 0" }}>{v("title") || RECOG_REASONS[v("reason_key")] || RECOG_CATS[v("category")] || "Recognition"}</h3>
          <p className="small"><b>{v("attribution") === "team" ? "Tokunbo Central team" : "From the team"}</b> recognized <b>{v("recipient_name") || v("recipient") || "…"}</b> · {RECOG_CATS[v("category")] ?? ""}</p>
          <blockquote className="quote" style={{ whiteSpace: "pre-wrap" }}>{v("message")}</blockquote>
        </div>
      )}
      <form method="get" action={BASE}>
        <input type="hidden" name="new" value="recognition" /><input type="hidden" name="preview" value="1" /><input type="hidden" name="return" value={link(BASE, {})} />
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="cr-to">Recipient (member)</label><input id="cr-to" name="recipient" defaultValue={v("recipient")} placeholder="Email, username or ID" /></div>
          <div className="field"><label htmlFor="cr-name">…or name, if not a member</label><input id="cr-name" name="recipient_name" defaultValue={v("recipient_name")} maxLength={120} /></div>
          <div className="field"><label htmlFor="cr-cat">Category</label><select id="cr-cat" name="category" defaultValue={v("category") || "member"} required>{Object.entries(RECOG_CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="cr-rs">Reason</label><select id="cr-rs" name="reason_key" defaultValue={v("reason_key")}><option value="">None</option>{Object.entries(RECOG_REASONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div className="field"><label htmlFor="cr-t">Title <span className="muted">(optional)</span></label><input id="cr-t" name="title" defaultValue={v("title")} maxLength={120} placeholder="Community support award" /></div>
        <div className="field"><label htmlFor="cr-m">Message</label><textarea id="cr-m" name="message" defaultValue={v("message")} required minLength={10} maxLength={1200} style={{ minHeight: 90 }} /></div>
        <div className="grid g2" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="cr-a">Attribution</label><select id="cr-a" name="attribution" defaultValue={v("attribution") || "team"}><option value="team">Tokunbo Central team</option><option value="staff">Me (staff member)</option></select></div>
          <div className="field"><label htmlFor="cr-v">Visibility</label><select id="cr-v" name="visibility" defaultValue={v("visibility") || "public"}><option value="public">Public</option><option value="members">Members only</option><option value="private">Private (recipient only)</option></select></div>
          <div className="field"><label htmlFor="cr-d">Publication destination</label><select id="cr-d" name="destination" defaultValue={v("destination") || "wall"}>{Object.entries(DEST).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div className="field"><label htmlFor="cr-c">Supporting context <span className="muted">(staff only)</span></label><textarea id="cr-c" name="context" defaultValue={v("context")} maxLength={2000} style={{ minHeight: 50 }} /></div>
        <div className="field"><label htmlFor="cr-i">Internal note <span className="muted">(staff only)</span></label><textarea id="cr-i" name="internal" defaultValue={v("internal")} maxLength={4000} style={{ minHeight: 50 }} /></div>
        <div className="row-actions"><button className="btn-a ghost">Preview</button><button className="btn-a" formAction={createRecognition} formMethod="post">Create for review</button></div>
      </form>
    </aside>
  );
}
