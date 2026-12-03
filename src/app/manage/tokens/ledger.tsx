import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, kindLabel } from "@/lib/admin/tokens";
import { adjust } from "./actions";
import { type SP, PER, Pager, Tok, MemberTokens, Notes, Close } from "./ui";

type Entry = { id: number; wp_id: number | null; user_id: string; name: string; kind: string; ref: string; amount: number; note: string; actor: string | null; created_at: string; rule_key: string; rule_version: number | null;
  reverses_id: number | null; related_type: string; related_id: string; reversed_by: number | null };
const COLS = sql`t.*, u.name, a.name actor, (select r.id from token_ledger r where r.reverses_id = t.id) reversed_by`;
const FROM = sql`token_ledger t join "user" u on u.id = t.user_id left join "user" a on a.id = t.actor_id`;
const TYPE = sql`case when t.kind in ('refund') then 'refund' when t.kind in ('clawback','reversal') then 'reversal' when t.kind = 'adjustment' then 'adjustment' when t.amount < 0 then 'spend' else 'earn' end`;
const TYPE_LABEL: Record<string, string> = { earn: "Earning", spend: "Spending", refund: "Refund", reversal: "Reversal", adjustment: "Adjustment" };
const typeOf = (e: Entry) => (e.kind === "refund" ? "refund" : ["clawback", "reversal"].includes(e.kind) ? "reversal" : e.kind === "adjustment" ? "adjustment" : e.amount < 0 ? "spend" : "earn");
const related = (e: Entry) => {
  if (!e.related_type) return e.ref;
  const tab = { recognition: "recognition", nomination: "nominations", redemption: "redemptions", referral: "referrals", token_entry: "ledger" }[e.related_type];
  return tab ? <a href={link(BASE, {}, { tab: tab === "recognition" ? undefined : tab, open: e.related_id })}>{e.related_type.replace("_", " ")} #{e.related_id}</a> : `${e.related_type} ${e.related_id}`;
};

export async function Ledger({ sp, staff }: { sp: SP; staff: Staff }) {
  const page = pageNum(sp.page);
  const member = sp.member && /^[0-9A-Za-z_-]{1,64}$/.test(sp.member) ? sp.member : "";
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const kinds = ((await sql`select distinct kind from token_ledger order by kind`) as { kind: string }[]).map((k) => k.kind);
  const kind = kinds.includes(sp.kind ?? "") ? sp.kind! : "";
  const type = TYPE_LABEL[sp.type ?? ""] ? sp.type! : "";
  const dir = sp.dir === "credit" || sp.dir === "debit" ? sp.dir : "";
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : ""; const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : "";
  const min = /^\d{1,6}$/.test(sp.min ?? "") ? Number(sp.min) : null; const max = /^\d{1,6}$/.test(sp.max ?? "") ? Number(sp.max) : null;
  const rel = (sp.rel ?? "").trim().slice(0, 60);
  const reversed = sp.rev === "1"; const dup = sp.dup === "1";
  const rows = (await sql`select ${COLS} from ${FROM}
    where (${member} = '' or t.user_id = ${member}) and (${q} = '' or t.id::text = ${q.replace(/^TXN-/i, "")} or u.name ilike ${like} or t.note ilike ${like} or t.ref ilike ${like})
      and (${kind} = '' or t.kind = ${kind}) and (${type} = '' or ${TYPE} = ${type}) and (${dir} = '' or (${dir} = 'credit' and t.amount > 0) or (${dir} = 'debit' and t.amount < 0))
      and (${from} = '' or t.created_at >= ${from || "1970-01-01"}::date) and (${to} = '' or t.created_at < ${to || "1970-01-01"}::date + 1)
      and (${min}::int is null or abs(t.amount) >= ${min}::int) and (${max}::int is null or abs(t.amount) <= ${max}::int)
      and (${rel} = '' or t.related_id = ${rel} or t.ref ilike ${`%${rel}%`})
      and (not ${reversed} or exists (select 1 from token_ledger r where r.reverses_id = t.id) or t.reverses_id is not null)
      and (not ${dup} or exists (select 1 from token_ledger d where d.id <> t.id and d.user_id = t.user_id and d.kind = t.kind and d.note = t.note and d.amount > 0 and t.amount > 0 and t.kind <> 'visit' and date_trunc('minute', d.created_at) = date_trunc('minute', t.created_at)))
    order by t.created_at desc, t.id desc limit ${PER + 1} offset ${(page - 1) * PER}`) as Entry[];
  const shown = rows.slice(0, PER);
  const any = member || q || kind || type || dir || from || to || min != null || max != null || rel || reversed || dup;
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="ledger" />{member && <input type="hidden" name="member" value={member} />}
        <input type="search" name="q" defaultValue={q} placeholder="Transaction ID, member, note or reference" aria-label="Search ledger" />
        <select name="type" defaultValue={type} aria-label="Transaction type"><option value="">Any type</option>{Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select name="kind" defaultValue={kind} aria-label="Source activity"><option value="">Any source</option>{kinds.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}</select>
        <select name="dir" defaultValue={dir} aria-label="Direction"><option value="">Credits and debits</option><option value="credit">Credits</option><option value="debit">Debits</option></select>
        <input type="date" name="from" defaultValue={from} aria-label="From date" />
        <input type="date" name="to" defaultValue={to} aria-label="To date" />
        <input name="min" inputMode="numeric" defaultValue={sp.min ?? ""} placeholder="Min tokens" aria-label="Minimum tokens" style={{ width: 110 }} />
        <input name="max" inputMode="numeric" defaultValue={sp.max ?? ""} placeholder="Max tokens" aria-label="Maximum tokens" style={{ width: 110 }} />
        <input name="rel" defaultValue={rel} placeholder="Related record or reference" aria-label="Related record" />
        <label className="check"><input type="checkbox" name="rev" value="1" defaultChecked={reversed} /> Reversed or reversing</label>
        <label className="check"><input type="checkbox" name="dup" value="1" defaultChecked={dup} /> Possible duplicates</label>
        <button className="btn-a ghost">Apply</button>
        {any && <a className="btn-a ghost" href={link(BASE, {}, { tab: "ledger" })}>Clear</a>}
      </form>
      {member && <p className="small">Showing one member&apos;s history. <a href={link(BASE, sp, { member: undefined, page: undefined })}>Show everyone</a></p>}
      {shown.length === 0 ? <div className="empty"><b>{any ? "No transactions match." : "The ledger is empty."}</b></div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Transaction</th><th>Member</th><th>Type</th><th className="num">Tokens</th></tr></thead>
          <tbody>{shown.map((e) => (
            <tr key={e.id} className={sp.open === String(e.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(e.id), member: sp.member })}>TXN-{e.id}</a><span className="sub">{when(e.created_at)}{e.rule_key ? ` · rule ${e.rule_key} v${e.rule_version}` : ""}</span></td>
              <td>{e.name}<span className="sub">{e.note || e.ref}</span></td>
              <td>{TYPE_LABEL[typeOf(e)]}<span className="sub">{kindLabel(e.kind)} · Posted{e.reversed_by ? " · reversed" : ""}</span></td>
              <td className="num"><Tok n={e.amount} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager sp={sp} page={page} shown={shown.length} more={rows.length > PER} />
      <p className="small muted">Every entry is posted and permanent: the database rejects edits and deletes. Mistakes are corrected with a linked compensating entry. Each award is unique per member, source and reference, so a retried event can&apos;t pay twice.</p>
      {can(staff, "tokens.export") && <p className="small"><a href={`${BASE}export/?what=ledger${member ? `&member=${member}` : ""}`}><Icon name="upload" size={14} /> Export ledger (CSV)</a></p>}
      {can(staff, "tokens.adjust") && (
        <details className="more"><summary>Post a staff adjustment</summary>
          <form action={adjust} className="grid g4" style={{ gap: 10, alignItems: "end" }}>
            <input type="hidden" name="return" value={link(BASE, sp)} /><input type="hidden" name="idem" value={randomUUID()} />
            <div className="field"><label htmlFor="ta-u">Member</label><input id="ta-u" name="user" defaultValue={member} placeholder="Email, username or ID" required /></div>
            <div className="field"><label htmlFor="ta-a">Tokens (+ credit, − debit)</label><input id="ta-a" name="amount" type="number" step="1" min={-10000} max={10000} required /></div>
            <div className="field"><label htmlFor="ta-r">Reason (shown in the ledger)</label><input id="ta-r" name="reason" required minLength={5} maxLength={300} /></div>
            <button className="btn-a">Post adjustment</button>
          </form>
          <p className="small muted">Adjustments don&apos;t count toward status levels, and a debit can&apos;t take a balance below zero. To undo a specific entry, open it and use Reverse.</p>
        </details>
      )}
    </>
  );
}

export async function EntryPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [e] = (await sql`select ${COLS} from ${FROM} where t.id = ${id}`) as Entry[];
  if (!e) return <aside className="panel drawer"><div className="empty"><b>No transaction with that ID.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const audits = (await sql`select action, actor_label, reason, created_at from admin_audit where (object_type = 'member' and object_id = ${e.user_id} and after->>'entry' = ${String(e.id)}) or (after->>'entry' = ${String(e.id)}) order by created_at limit 10`.catch(() => [])) as { action: string; actor_label: string; reason: string; created_at: string }[];
  const [rule] = e.rule_key ? (await sql`select label, amount, limit_kind, version from token_rules where key = ${e.rule_key} and version = ${e.rule_version}`) as { label: string; amount: number; limit_kind: string; version: number }[] : [];
  return (
    <aside className="panel drawer" aria-label="Transaction details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">TXN-{e.id} · {when(e.created_at)}</div>
          <h2><Tok n={e.amount} /> tokens · {kindLabel(e.kind)}</h2>
          <div className="states"><span className="pill ok">Posted</span><span className="pill muted">{TYPE_LABEL[typeOf(e)]}</span>{e.reversed_by && <span className="pill bad">Reversed</span>}</div>
        </div>
        <Close href={close} />
      </div>
      <dl className="kv">
        <dt>Member</dt><dd><a href={link(BASE, {}, { tab: "ledger", member: e.user_id })}>{e.name}</a></dd>
        <dt>Direction</dt><dd>{e.amount > 0 ? "Credit" : "Debit"} of {Math.abs(e.amount).toLocaleString()}</dd>
        <dt>Note</dt><dd>{e.note || "—"}</dd>
        <dt>Source record</dt><dd>{related(e)}</dd>
        <dt>Rule</dt><dd>{rule ? `${rule.label} · version ${rule.version} (${rule.amount} tokens)` : e.wp_id ? "Awarded on WordPress (rule not recorded per entry there)" : "None"}</dd>
        <dt>Idempotency reference</dt><dd><code>{e.ref}</code><span className="sub">Unique per member and source: a repeat with this reference returns this entry instead of posting again.</span></dd>
        {e.reverses_id && <><dt>Corrects</dt><dd><a href={link(BASE, {}, { tab: "ledger", open: String(e.reverses_id) })}>TXN-{e.reverses_id}</a></dd></>}
        {e.reversed_by && <><dt>Corrected by</dt><dd><a href={link(BASE, {}, { tab: "ledger", open: String(e.reversed_by) })}>TXN-{e.reversed_by}</a></dd></>}
        <dt>Posted by</dt><dd>{e.actor ?? (e.wp_id ? `WordPress (entry ${e.wp_id})` : "System")}</dd>
      </dl>
      {audits.length > 0 && <><h3>Audit</h3><ul className="timeline">{audits.map((a, i) => <li key={i}><b>{a.action}</b> · {a.actor_label} · {when(a.created_at)}{a.reason ? <span className="sub">{a.reason}</span> : null}</li>)}</ul></>}
      {can(staff, "tokens.adjust") && !e.reversed_by && !e.reverses_id && (
        <details className="more"><summary>Reverse this entry</summary>
          <form action={adjust}><input type="hidden" name="reverses" value={e.id} /><input type="hidden" name="return" value={here} />
            <input name="reason" required minLength={5} maxLength={300} placeholder="Reason (shown in the ledger)" aria-label="Reason" /> <button className="btn-a wine sm" data-confirm={`Post a compensating entry of ${-e.amount} tokens?`}>Post reversal of {(-e.amount).toLocaleString()}</button>
            <p className="small muted">{e.amount > 0 ? "Reversing an earning lowers lifetime tokens too, and may take the balance below zero." : "Reversing a debit returns spendable tokens only; it doesn't add lifetime tokens."}</p></form></details>
      )}
      <MemberTokens uid={e.user_id} name={e.name} compact />
      <h3>Notes</h3>
      <Notes type="token_entry" id={e.id} here={here} />
    </aside>
  );
}

export async function MemberPanel({ uid, sp }: { uid: string; sp: SP }) {
  const close = link(BASE, sp, { member: undefined });
  const [u] = (await sql`select id, name from "user" where id = ${uid}`) as { id: string; name: string }[];
  if (!u) return <aside className="panel drawer"><div className="empty"><b>Member not found.</b><a href={close}>Close</a></div></aside>;
  return (
    <aside className="panel drawer" aria-label="Member tokens">
      <div className="drawer-h"><div><div className="muted small">Member</div><h2>{u.name}</h2></div><Close href={close} /></div>
      <MemberTokens uid={u.id} name={u.name} />
    </aside>
  );
}
