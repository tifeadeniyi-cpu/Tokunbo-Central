import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { BASE, QUAL, REWARD, ruleFor } from "@/lib/admin/tokens";
import { decideReferral } from "./actions";
import { type SP, PER, Pill, Pager, Notes, Close } from "./ui";

type Row = { id: number; referrer_id: string; referrer: string; referred_id: string; referred: string; registered_at: string | null; qualification: string; reward: string; reward_entry_id: number | null; reward_amount: number | null;
  signals: string[]; decision_reason: string; version: number; created_at: string; verified: boolean; referred_joined: string; same_month: number };
const COLS = sql`f.*, a.name referrer, b.name referred, b."emailVerified" verified, b."createdAt" referred_joined, l.amount reward_amount,
  (select count(*)::int from token_referrals x where x.referrer_id = f.referrer_id and date_trunc('month', coalesce(x.registered_at, x.created_at)) = date_trunc('month', coalesce(f.registered_at, f.created_at))) same_month`;
const FROM = sql`token_referrals f join "user" a on a.id = f.referrer_id join "user" b on b.id = f.referred_id left join token_ledger l on l.id = f.reward_entry_id`;

export async function Referrals({ sp, staff }: { sp: SP; staff: Staff }) {
  void staff;
  const page = pageNum(sp.page);
  const q = (sp.q ?? "").trim().slice(0, 80); const like = `%${q}%`;
  const st = sp.st === "review" || QUAL[sp.st ?? ""] || REWARD[sp.st ?? ""] ? sp.st! : "";
  const rows = (await sql`select ${COLS} from ${FROM}
    where (${q} = '' or f.id::text = ${q} or a.name ilike ${like} or b.name ilike ${like})
      and (${st} = '' or (${st} = 'review' and f.qualification in ('pending','under_review')) or f.qualification = ${st} or f.reward = ${st})
    order by f.created_at desc limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
  const shown = rows.slice(0, PER);
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="referrals" />
        <input type="search" name="q" defaultValue={q} placeholder="Referral ID or member" aria-label="Search referrals" />
        <select name="st" defaultValue={st} aria-label="State"><option value="">Any state</option><option value="review">Needs review</option>{Object.entries(QUAL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}{Object.entries(REWARD).map(([k, [l]]) => <option key={`r-${k}`} value={k}>{l}</option>)}</select>
        <button className="btn-a ghost">Apply</button>
        {(q || st) && <a className="btn-a ghost" href={link(BASE, {}, { tab: "referrals" })}>Clear</a>}
      </form>
      {shown.length === 0 ? <div className="empty"><b>{q || st ? "No referrals match." : "No referrals yet."}</b></div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Referral</th><th>Referred member</th><th>Qualification</th><th>Reward</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}>
              <td><a className="ttl" href={link(BASE, sp, { open: String(r.id) })}>{r.referrer}</a><span className="sub">REF-{r.id}{r.signals.length ? ` · ${r.signals.length} review signal${r.signals.length === 1 ? "" : "s"}` : ""}</span></td>
              <td>{r.referred}<span className="sub">Registered {day(r.registered_at ?? r.referred_joined)}</span></td>
              <td><Pill v={QUAL[r.qualification]} /></td>
              <td><Pill v={REWARD[r.reward]} />{r.reward_amount ? <span className="sub">{r.reward_amount} tokens</span> : null}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <Pager sp={sp} page={page} shown={shown.length} more={rows.length > PER} />
      <p className="small muted">Copied from WordPress invite links (tctx_invited_by). Self-referrals are impossible by design, each member can be referred once, and a reward posts only after qualification.</p>
    </>
  );
}

export async function ReferralPanel({ id, sp, staff }: { id: string; sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { open: undefined });
  const [r] = (await sql`select ${COLS} from ${FROM} where f.id = ${id}`) as Row[];
  if (!r) return <aside className="panel drawer"><div className="empty"><b>That referral doesn&apos;t exist.</b><a href={close}>Close</a></div></aside>;
  const here = link(BASE, sp);
  const rule = await ruleFor("invite");
  const review = can(staff, "referrals.review");
  const signals: string[] = [...r.signals];
  if (review && r.same_month > 5) signals.push(`${r.same_month} referrals by this member in the same month`);
  const H = ({ op }: { op: string }) => <><input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /><input type="hidden" name="return" value={here} />{op && <input type="hidden" name="op" value={op} />}</>;
  return (
    <aside className="panel drawer" aria-label="Referral details">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}><div className="muted small">REF-{r.id}</div><h2>{r.referrer} → {r.referred}</h2>
          <div className="states"><Pill v={QUAL[r.qualification]} /><Pill v={REWARD[r.reward]} /></div></div>
        <Close href={close} />
      </div>
      <h3>Qualification</h3>
      <ul className="list">
        <li><span className="grow">Different people (no self-referral)</span><span className="pill ok">Met</span></li>
        <li><span className="grow">Referred member confirmed their email</span><span className={`pill ${r.verified ? "ok" : "warn"}`}>{r.verified ? "Met" : "Not yet"}</span></li>
        <li><span className="grow">Referrer under the monthly limit ({rule?.limit_value ?? "—"})</span><span className="pill muted">Checked when rewarding</span></li>
      </ul>
      <dl className="kv">
        <dt>Registered</dt><dd>{when(r.registered_at ?? r.referred_joined)}</dd>
        <dt>Reward</dt><dd>{r.reward_entry_id ? <a href={link(BASE, {}, { tab: "ledger", open: String(r.reward_entry_id) })}>TXN-{r.reward_entry_id} · {r.reward_amount} tokens</a> : `None yet${rule ? ` (rule: ${rule.amount} tokens, v${rule.version})` : ""}`}</dd>
        {r.decision_reason && <><dt>Decision note</dt><dd>{r.decision_reason}</dd></>}
      </dl>
      {review ? (
        <>
          <h3>Review signals</h3>
          {signals.length ? <ul className="list">{signals.map((s, i) => <li key={i}><span className="grow">{s}</span></li>)}</ul> : <p className="small muted">No signals. Signals are prompts for a closer look, never proof of abuse.</p>}
          <form action={decideReferral}><H op="" />
            <div className="field"><label htmlFor="rf">Reason <span className="muted">(required)</span></label><input id="rf" name="reason" maxLength={1000} /></div>
            <div className="row-actions" style={{ flexWrap: "wrap" }}>
              {r.reward !== "rewarded" && r.qualification !== "rejected" && <button className="btn-a sm" name="op" value="approve" disabled={!r.verified} title={r.verified ? undefined : "The referred member hasn't confirmed their email"}>Approve and reward</button>}
              {r.qualification === "pending" && <button className="btn-a ghost sm" name="op" value="review">Mark for review</button>}
              {r.reward !== "rewarded" && r.qualification !== "rejected" && <button className="btn-a ghost sm" name="op" value="reject">Reject</button>}
              {r.reward === "rewarded" && <button className="btn-a wine sm" name="op" value="reverse" data-confirm="Post a linked reversal of this referral reward?">Reverse reward</button>}
            </div>
          </form>
        </>
      ) : <p className="small muted">Review signals and decisions need the Review Referrals permission.</p>}
      <h3>Decision history</h3>
      <Notes type="referral" id={r.id} here={here} />
    </aside>
  );
}
