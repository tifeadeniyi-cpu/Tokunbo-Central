import { sql } from "@/lib/db";
import { when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { BASE, memberSummary, currentTiers, tierFor, kindLabel } from "@/lib/admin/tokens";
import { tokenNote } from "./actions";

export type SP = Record<string, string | undefined>;
export const PER = 25;
export const Pill = ({ v }: { v?: [string, string] }) => (v ? <span className={`pill ${v[1]}`}>{v[0]}</span> : null);
export const Tok = ({ n }: { n: number }) => <span className="nowrap" style={{ color: n < 0 ? "var(--a-wine)" : undefined }}>{n > 0 ? "+" : ""}{n.toLocaleString()}</span>;

export function Pager({ sp, page, shown, more }: { sp: SP; page: number; shown: number; more: boolean }) {
  return (
    <div className="pager"><span>Showing {shown ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + shown}</span>
      {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1), open: undefined })}>Previous</a>}
      {more && <a className="btn-a wine sm" href={link(BASE, sp, { page: String(page + 1), open: undefined })}>Next</a>}</div>
  );
}

/** Spendable and lifetime kept apart; level follows lifetime only. */
export async function MemberTokens({ uid, name, compact = false }: { uid: string; name: string; compact?: boolean }) {
  const [s, tiers] = await Promise.all([memberSummary(uid), currentTiers()]);
  const t = tierFor(tiers, s.lifetime);
  const recent = compact ? [] : (await sql`select id, kind, amount, created_at from token_ledger where user_id = ${uid} order by created_at desc, id desc limit 5`) as { id: number; kind: string; amount: number; created_at: string }[];
  return (
    <div className="panel" style={{ padding: 12, margin: "10px 0", boxShadow: "none" }}>
      <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Member token summary · {name}</div>
      <dl className="kv" style={{ margin: 0 }}>
        <dt>Spendable balance</dt><dd>{s.spendable.toLocaleString()}</dd>
        <dt>Lifetime earned</dt><dd>{s.lifetime.toLocaleString()}</dd>
        <dt>Status level</dt><dd><b style={{ color: t.cur?.color }}>{t.cur?.name ?? "—"}</b>{t.next ? <span className="sub">{t.toNext.toLocaleString()} more lifetime tokens to {t.next.name}</span> : <span className="sub">Highest level</span>}
          {t.next && <span className="meter" aria-label={`${t.pct}% of the way to ${t.next.name}`} style={{ display: "block", height: 6, background: "var(--a-line, #DCE2D8)", borderRadius: 4, marginTop: 4 }}><span style={{ display: "block", width: `${t.pct}%`, height: 6, background: "var(--a-green, #244D3B)", borderRadius: 4 }} /></span>}</dd>
        <dt>Reservations</dt><dd className="muted">Not used: spending posts immediately</dd>
      </dl>
      {recent.length > 0 && <ul className="list" style={{ marginTop: 6 }}>{recent.map((r) => <li key={r.id}><span className="grow"><a href={link(BASE, {}, { tab: "ledger", open: String(r.id) })}>#{r.id} {kindLabel(r.kind)}</a><span>{when(r.created_at)}</span></span><b><Tok n={r.amount} /></b></li>)}</ul>}
      <p className="small muted" style={{ margin: "6px 0 0" }}>Spending tokens never lowers lifetime status. <a href={link(BASE, {}, { tab: "ledger", member: uid })}>Token history</a> · <a href={`/manage/members/?open=${encodeURIComponent(uid)}`}>Member profile</a></p>
    </div>
  );
}

export function Notes({ type, id, here }: { type: string; id: string | number; here: string }) {
  return (
    <>
      <form action={tokenNote}><input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} />
        <div className="field"><label>Internal note <span className="muted">(staff only, never sent to members)</span><textarea name="body" required minLength={2} maxLength={4000} style={{ minHeight: 60 }} /></label></div>
        <button className="btn-a ghost sm">Add note</button></form>
      <RecordTimeline type={type} id={String(id)} />
    </>
  );
}

export const Close = ({ href }: { href: string }) => <div className="x"><a href={href} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>;
