import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { BASE, REDEEM, REFUND, OPEN_REDEEM } from "@/lib/admin/tokens";
import { updateRedemption } from "./actions";
import { type SP, PER, Pill, Pager, MemberTokens, Notes, Close } from "./ui";

type Row = { id: number; user_id: string; name: string; benefit: string; benefit_label: string | null; rule_version: number | null; tokens: number; debit_entry_id: number | null; refund_entry_id: number | null; refund_state: string; state: string;
  owner: string | null; target_date: string | null; instructions: string; related_type: string; related_id: string; evidence_url: string; evidence_ref: string; member_update: string; decision_reason: string; version: number; created_at: string; debit_amount: number | null };
const COLS = sql`r.*, r.target_date::text target_date, u.name, o.name owner, l.amount debit_amount,
  (select label from token_rules x where x.key = r.benefit order by (x.version = r.rule_version) desc, x.version desc limit 1) benefit_label`;
const FROM = sql`token_redemptions r join "user" u on u.id = r.user_id left join "user" o on o.id = r.owner_id left join token_ledger l on l.id = r.debit_entry_id`;
const relLink = (r: Row) => {
  if (!r.related_type) return "—";
  const tab = r.related_type === "nomination" ? "nominations" : r.related_type === "recognition" ? undefined : null;
  if (tab === null) return `${r.related_type} ${r.related_id}`;
  return <a href={link(BASE, {}, { tab, open: r.related_id })}>{r.related_type} #{r.related_id}</a>;
};

export async function Redemptions({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const st = ["open", "unassigned", "due", "refund", "all"].includes(sp.st ?? "") || REDEEM[sp.st ?? ""] ? sp.st! : "open";
  const benefits = (await sql`select distinct on (key) key, label from token_rules where direction = 'spend' order by key, version desc`) as { key: string; label: string }[];
  const benefit = benefits.some((b) => b.key === sp.benefit) ? sp.benefit! : "";
  const mine = sp.owner === "me";
  const rows = (await sql`select ${COLS} from ${FROM}
    where (${q} = '' or r.id::text = ${q.replace(/^RDM-/i, "")} or u.name ilike ${like} or r.instructions ilike ${like})
      and (${st} = 'all' or (${st} = 'open' and r.state = any(${OPEN_REDEEM})) or (${st} = 'unassigned' and r.state = any(${OPEN_REDEEM}) and r.owner_id is null)
        or (${st} = 'due' and r.state = any(${OPEN_REDEEM}) and r.target_date <= current_date + 3)
        or (${st} = 'refund' and (r.refund_state = 'failed' or (r.state in ('declined','cancelled') and r.refund_state in ('none','requested') and r.debit_entry_id is not null))) or r.state = ${st})
      and (${benefit} = '' or r.benefit = ${benefit}) and (not ${mine} or r.owner_id = ${staff.id})
    order by r.target_date nulls last, r.created_at limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
  const shown = rows.slice(0, PER);
  const any = q || st !== "open" || benefit || mine;
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="redemptions" />
        <input type="search" name="q" defaultValue={q} placeholder="ID, member or instructions" aria-label="Search redemptions" />
        <select name="st" defaultValue={st} aria-label="Fulfillment state"><option value="open">Open</option><option value="unassigned">Unassigned</option><option value="due">Due within 3 days</option><option value="refund">Refund failed or owed</option><option value="all">All</option>{Object.entries(REDEEM).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="benefit" defaultValue={benefit} aria-label="Benefit"><option value="">Any benefit</option>{benefits.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}</select>
        <label className="check"><input type="checkbox" name="owner" value="me" defaultChecked={mine} /> Mine</label>
        <button className="btn-a ghost">Apply</button>
        {any && <a className="btn-a ghost" href={link(BASE, {}, { tab: "redemptions" })}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{any ? "No redemptions match." : "No open redemptions."}</b>{any ? "" : "Members still spend tokens on WordPress; requests made on the new site appear here."}</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Request</th><th className="num">Tokens</th><th>Owner</th><th>State</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(r.id) })}>{r.benefit_label ?? r.benefit}</a><span className="sub">RDM-{r.id} · {r.name} · {day(r.created_at)}</span></td>
              <td className="num">{r.tokens}<span className="sub">{r.debit_entry_id ? "Debited" : "No debit"}</span></td>
              <td>{r.owner ?? "Unassigned"}<span className="sub">{r.target_date ? `Due ${r.target_date}` : "No target"}</span></td>
              <td><Pill v={REDEEM[r.state]} />{r.refund_state !== "none" && <span className="sub">{REFUND[r.refund_state]?.[0]}</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager sp={sp} page={page} shown={shown.length} more={rows.length > PER} />
    </>
  );
}

export async function RedemptionPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [r] = (await sql`select ${COLS} from ${FROM} where r.id = ${id}`) as Row[];
  if (!r) return <aside className="panel drawer"><div className="empty"><b>That redemption doesn&apos;t exist.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const ok = can(staff, "redemptions.fulfill");
  const H = ({ op }: { op: string }) => <><input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value={op} /></>;
  const is = (...s: string[]) => s.includes(r.state);
  const eligible = r.debit_entry_id && r.refund_state !== "refunded" && (is("declined", "cancelled") || can(staff, "tokens.adjust"));
  const debitOk = r.debit_entry_id && r.debit_amount === -r.tokens;
  return (
    <aside className="panel drawer" aria-label="Redemption details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">RDM-{r.id} · requested {when(r.created_at)}</div>
          <h2>{r.benefit_label ?? r.benefit}</h2>
          <div className="states"><Pill v={REDEEM[r.state]} /><Pill v={REFUND[r.refund_state]} /><span className={`pill ${debitOk ? "ok" : "bad"}`}>{debitOk ? `Debit posted · ${r.tokens}` : r.debit_entry_id ? "Debit doesn't match" : "No debit linked"}</span></div>
        </div>
        <Close href={close} />
      </div>
      <dl className="kv">
        <dt>Member</dt><dd>{r.name}</dd>
        <dt>Linked debit</dt><dd>{r.debit_entry_id ? <a href={link(BASE, {}, { tab: "ledger", open: String(r.debit_entry_id) })}>TXN-{r.debit_entry_id}</a> : "None"} {r.rule_version ? `· priced by rule v${r.rule_version}` : ""}</dd>
        <dt>Related</dt><dd>{relLink(r)}</dd>
        <dt>Instructions</dt><dd style={{ whiteSpace: "pre-wrap" }}>{r.instructions || "None"}</dd>
        <dt>Eligibility</dt><dd>{debitOk ? "Tokens debited for the right amount" : "Check the debit before fulfilling"}</dd>
        <dt>Delivery requires</dt><dd>A publication link (https) or the linked content record</dd>
        <dt>Owner</dt><dd>{r.owner ?? "Unassigned"}{r.target_date ? ` · due ${r.target_date}` : ""}</dd>
        {r.member_update && <><dt>Member-facing update</dt><dd style={{ whiteSpace: "pre-wrap" }}>{r.member_update}</dd></>}
        {(r.evidence_url || r.evidence_ref) && <><dt>Fulfillment evidence</dt><dd>{r.evidence_url && <a href={r.evidence_url} target="_blank" rel="noopener nofollow">{r.evidence_url}</a>} {r.evidence_ref}</dd></>}
        <dt>Refund</dt><dd>{REFUND[r.refund_state]?.[0]}{r.refund_entry_id ? <> · <a href={link(BASE, {}, { tab: "ledger", open: String(r.refund_entry_id) })}>TXN-{r.refund_entry_id}</a></> : null}</dd>
        {r.decision_reason && <><dt>Reason</dt><dd>{r.decision_reason}</dd></>}
      </dl>
      {ok && (
        <>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            {is("requested") && <form action={updateRedemption}><H op="review" /><button className="btn-a ghost sm">Start review</button></form>}
            {is("requested", "under_review", "awaiting_member") && <form action={updateRedemption}><H op="approve" /><button className="btn-a sm" disabled={!debitOk} title={debitOk ? undefined : "The debit is missing or doesn't match"}>Approve</button></form>}
            {is("approved") && <form action={updateRedemption}><H op="start" /><button className="btn-a sm">Start fulfillment</button></form>}
            {is("awaiting_member") && <form action={updateRedemption}><H op="resume" /><button className="btn-a ghost sm">Member replied</button></form>}
          </div>
          {is("approved", "in_progress") && (
            <details className="more" open><summary>Mark fulfilled</summary><form action={updateRedemption}><H op="fulfill" />
              <div className="field"><label htmlFor="ev">Publication link</label><input id="ev" name="evidence_url" type="url" placeholder="https://…" /></div>
              <div className="field"><label htmlFor="er">…or linked content record</label><input id="er" name="evidence_ref" placeholder="Post #123, newsletter of 5 Dec" /></div>
              <div className="field"><label htmlFor="mu">Update for the member <span className="muted">(optional)</span></label><textarea id="mu" name="member_update" maxLength={2000} style={{ minHeight: 50 }} /></div>
              <button className="btn-a sm">Mark fulfilled</button></form></details>
          )}
          {is("requested", "under_review", "approved") && <details className="more"><summary>Request information from the member</summary><form action={updateRedemption}><H op="info" />
            <textarea name="member_update" required minLength={10} maxLength={2000} placeholder="What you need (the member reads this)" aria-label="Message to member" style={{ minHeight: 60 }} /><button className="btn-a ghost sm">Send request</button></form></details>}
          <details className="more"><summary>Assign owner and target date</summary><form action={updateRedemption}><H op="assign" />
            <div className="grid g2" style={{ gap: 10 }}><input name="owner" required placeholder="Email or username" aria-label="Owner" /><input type="date" name="target_date" defaultValue={r.target_date ?? ""} aria-label="Target delivery date" /></div>
            <button className="btn-a ghost sm">Assign</button></form></details>
          {is("requested", "under_review", "awaiting_member") && <details className="more"><summary>Decline</summary><form action={updateRedemption}><H op="decline" /><input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" /> <button className="btn-a ghost sm">Decline</button></form></details>}
          {is(...["requested", "under_review", "awaiting_member", "approved", "in_progress"]) && <details className="more"><summary>Cancel</summary><form action={updateRedemption}><H op="cancel" /><input name="reason" required minLength={5} placeholder="Reason" aria-label="Reason" /> <button className="btn-a ghost sm">Cancel request</button></form></details>}
          {eligible && <details className="more" open={is("declined", "cancelled")}><summary>Refund {r.tokens} tokens</summary><form action={updateRedemption}><H op="refund" /><input name="reason" required minLength={5} placeholder="Reason (shown in the ledger)" aria-label="Refund reason" /> <button className="btn-a wine sm">Refund as a ledger credit</button>
            <p className="small muted">Posts one linked credit. Pressing twice can&apos;t refund twice. The original debit and history stay.</p></form></details>}
        </>
      )}
      <MemberTokens uid={r.user_id} name={r.name} compact />
      <h3>Activity</h3>
      <Notes type="redemption" id={r.id} here={here} />
    </aside>
  );
}
