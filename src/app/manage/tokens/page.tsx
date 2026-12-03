import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { ago, day } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { adjust } from "./actions";

export const metadata: Metadata = { title: "Tokens & Referrals" };
type SP = { tab?: string; user?: string; kind?: string; page?: string; ok?: string; err?: string };
const PER = 50;

export default async function Tokens({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("tokens.view", "/manage/tokens/");
  const sp = await searchParams;
  const tab = ["ledger", "balances", "rules", "abuse", "redemptions", "referrals"].includes(sp.tab ?? "") ? sp.tab! : "ledger";
  const page = pageNum(sp.page);
  const user = sp.user && /^[0-9A-Za-z_-]{1,64}$/.test(sp.user) ? sp.user : "";
  const here = link("/manage/tokens/", sp);
  const [s] = (await sql`select coalesce(sum(amount) filter (where amount > 0), 0)::int issued, coalesce(-sum(amount) filter (where amount < 0), 0)::int debited,
    count(distinct user_id)::int members, count(*) filter (where kind in ('clawback','reversal'))::int reversals from token_ledger`) as { issued: number; debited: number; members: number; reversals: number }[];
  const kinds = (await sql`select kind, count(*)::int n, sum(amount)::int total from token_ledger group by kind order by n desc`) as { kind: string; n: number; total: number }[];

  return (
    <>
      <div className="adm-head"><div><h1>Tokens &amp; Referrals</h1><p>An append-only ledger. Lifetime earned and spendable balance are separate; corrections are new entries, never edits.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="coin" /></span><span><span className="lbl">Issued</span><span className="val">{s!.issued.toLocaleString()}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="coin" /></span><span><span className="lbl">Debited / clawed back</span><span className="val">{s!.debited.toLocaleString()}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="users" /></span><span><span className="lbl">Members with tokens</span><span className="val">{s!.members}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Reversals</span><span className="val">{s!.reversals}</span></span></div>
      </section>
      <section className="panel">
        <nav className="tabs">{[["ledger", "Token ledger"], ["balances", "Balances & status"], ["rules", "Earning rules"], ["abuse", "Abuse review"], ["redemptions", "Redemptions"], ["referrals", "Referrals"]].map(([k, l]) => (
          <a key={k} href={link("/manage/tokens/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
        {tab === "ledger" && <Ledger sp={sp} page={page} user={user} kinds={kinds.map((k) => k.kind)} />}
        {tab === "balances" && <Balances />}
        {tab === "rules" && (
          <>
            <p className="muted small">Earning still happens on WordPress (Snippets 198 and 201) until members&apos; activity moves. What the ledger shows so far, by earning type:</p>
            <table className="tbl"><thead><tr><th>Type</th><th className="num">Entries</th><th className="num">Net tokens</th></tr></thead>
              <tbody>{kinds.map((k) => <tr key={k.kind}><td>{k.kind}</td><td className="num">{k.n}</td><td className="num">{k.total}</td></tr>)}</tbody></table>
            <p className="muted small">Each entry is unique per member, type and reference (for example one “visit” per day), so a retried event can&apos;t pay twice. The iCount award must stay unlinkable to survey answers; it remains on WordPress until a non-linkable proof is designed.</p>
          </>
        )}
        {tab === "abuse" && <Abuse />}
        {(tab === "redemptions" || tab === "referrals") && <div className="empty"><b>{tab === "redemptions" ? "No redemptions on the new site yet." : "Referral data isn't in the export yet."}</b>{tab === "redemptions" ? "Spending tokens (for example on Spotlight) still happens on WordPress. Debits will appear in the ledger when it moves." : "Invites are recorded as “invite” ledger entries; referral links themselves live in WordPress user meta."}</div>}
      </section>
      {can(staff, "tokens.adjust") && (
        <section className="panel">
          <h2>Adjust a balance</h2>
          <form action={adjust} className="grid g4" style={{ gap: 12, marginTop: 10, alignItems: "end" }}>
            <input type="hidden" name="return" value={here} />
            <div className="field"><label htmlFor="tuser">Member id</label><input id="tuser" name="user" defaultValue={user} placeholder="wp_12" required /></div>
            <div className="field"><label htmlFor="tamount">Tokens (+ credit, − debit)</label><input id="tamount" name="amount" type="number" step="1" required /></div>
            <div className="field"><label htmlFor="treason">Reason</label><input id="treason" name="reason" required /></div>
            <div className="field"><label htmlFor="trev">Reverses entry # (optional)</label><input id="trev" name="reverses" inputMode="numeric" /></div>
            <button className="btn-a">Add ledger entry</button>
          </form>
        </section>
      )}
    </>
  );
}

async function Ledger({ sp, page, user, kinds }: { sp: SP; page: number; user: string; kinds: string[] }) {
  const kind = kinds.includes(sp.kind ?? "") ? sp.kind! : "";
  const rows = (await sql`select t.id, t.kind, t.ref, t.amount, t.note, t.created_at, u.name, u.id uid, a.name actor from token_ledger t join "user" u on u.id = t.user_id left join "user" a on a.id = t.actor_id
    where (${user} = '' or t.user_id = ${user}) and (${kind} = '' or t.kind = ${kind}) order by t.created_at desc, t.id desc limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; kind: string; ref: string; amount: number; note: string; created_at: string; name: string; uid: string; actor: string | null }[];
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="ledger" />
        <input name="user" defaultValue={user} placeholder="Member id, e.g. wp_12" aria-label="Member id" />
        <select name="kind" defaultValue={kind} aria-label="Type"><option value="">All types</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
        <button className="btn-a ghost">Filter</button></form>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>#</th><th>Member</th><th>Type</th><th>Note</th><th className="num">Tokens</th><th>When</th></tr></thead>
        <tbody>{rows.slice(0, PER).map((r) => (
          <tr key={r.id}><td className="small">{r.id}</td><td><a href={link("/manage/tokens/", {}, { user: r.uid })}>{r.name}</a></td><td>{r.kind}</td>
            <td className="small">{r.note}<span className="sub">{r.ref}{r.actor ? ` · by ${r.actor}` : ""}</span></td>
            <td className="num" style={{ color: r.amount < 0 ? "var(--a-wine)" : undefined }}>{r.amount > 0 ? "+" : ""}{r.amount}</td><td>{ago(r.created_at)}</td></tr>
        ))}</tbody></table></div>
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/tokens/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/tokens/", sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function Balances() {
  const rows = (await sql`select u.id, u.name, sum(t.amount)::int spendable, coalesce(sum(t.amount) filter (where t.amount > 0 and t.kind not in ('grant')), 0)::int earned,
      coalesce(sum(t.amount) filter (where t.kind = 'grant'), 0)::int granted, max(t.created_at) last
    from token_ledger t join "user" u on u.id = t.user_id group by u.id order by earned desc limit 100`) as { id: string; name: string; spendable: number; earned: number; granted: number; last: string }[];
  return (
    <>
      <p className="muted small">Status badges follow lifetime earned tokens, which spending never lowers. Staff grants are shown separately and don&apos;t count toward status.</p>
      <table className="tbl"><thead><tr><th>Member</th><th className="num">Lifetime earned</th><th className="num">Staff grants</th><th className="num">Spendable</th><th>Last entry</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><a href={link("/manage/tokens/", {}, { user: r.id })}>{r.name}</a></td><td className="num">{r.earned}</td><td className="num">{r.granted}</td><td className="num">{r.spendable}</td><td>{day(r.last)}</td></tr>)}</tbody></table>
    </>
  );
}

async function Abuse() {
  const rows = (await sql`select u.id, u.name, count(*)::int n, sum(t.amount)::int total, count(distinct date_trunc('day', t.created_at))::int days
    from token_ledger t join "user" u on u.id = t.user_id where t.created_at > now() - interval '30 days' and t.amount > 0
    group by u.id having count(*) > 30 or sum(t.amount) > 300 order by total desc limit 50`) as { id: string; name: string; n: number; total: number; days: number }[];
  return rows.length === 0 ? <div className="empty"><b>Nothing unusual in the last 30 days.</b>Members with more than 30 credits or 300 tokens in 30 days are listed here for review.</div> : (
    <table className="tbl"><thead><tr><th>Member</th><th className="num">Credits</th><th className="num">Tokens</th><th className="num">Active days</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td><a href={link("/manage/tokens/", {}, { user: r.id })}>{r.name}</a></td><td className="num">{r.n}</td><td className="num">{r.total}</td><td className="num">{r.days}</td></tr>)}</tbody></table>
  );
}
