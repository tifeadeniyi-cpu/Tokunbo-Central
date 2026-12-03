import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { BASE, currentTiers, currentRules, tokenSettings, tierProblems, LIMIT, type Rule } from "@/lib/admin/tokens";
import { saveRule, saveTiers } from "./actions";
import { type SP, MemberTokens, Close } from "./ui";

/** Count members per level for a set of thresholds, from lifetime tokens. */
async function countsFor(th: number[]) {
  const rows = (await sql`select lifetime from token_balances`) as { lifetime: number }[];
  const out = th.map(() => 0);
  for (const r of rows) { let idx = -1; th.forEach((t, i) => { if (r.lifetime >= t) idx = i; }); if (idx >= 0) out[idx]!++; }
  return out;
}

export async function Levels({ sp, staff }: { sp: SP; staff: Staff }) {
  const tiers = await currentTiers();
  const counts = await countsFor(tiers.map((t) => t.threshold));
  const [noTokens] = (await sql`select count(*)::int n from "user" u where not exists (select 1 from token_ledger t where t.user_id = u.id)`) as { n: number }[];
  const editing = sp.tedit === "1" && can(staff, "tiers.manage");
  const proposed = editing ? Array.from({ length: 8 }, (_, i) => ({ name: (sp[`name_${i}`] ?? tiers[i]?.name ?? "").slice(0, 60), threshold: sp[`threshold_${i}`] !== undefined ? Number(sp[`threshold_${i}`]) : tiers[i]?.threshold ?? NaN, color: sp[`color_${i}`] ?? tiers[i]?.color ?? "#244D3B", description: (sp[`description_${i}`] ?? tiers[i]?.description ?? "").slice(0, 300), benefits: (sp[`benefits_${i}`] ?? tiers[i]?.benefits ?? "").slice(0, 300) }))
    .filter((t) => t.name || Number.isFinite(t.threshold)) : [];
  const previewing = editing && sp.tprev === "1";
  const sorted = [...proposed].sort((a, b) => a.threshold - b.threshold);
  const problems = previewing ? tierProblems(sorted) : [];
  const newCounts = previewing && !problems.length ? await countsFor(sorted.map((t) => t.threshold)) : [];
  const pm = (sp.pm ?? "").trim().slice(0, 120);
  const [pmUser] = pm ? (await sql`select id, name from "user" where lower(email) = lower(${pm}) or lower(username) = lower(${pm}) or id = ${pm} limit 1`) as { id: string; name: string }[] : [];
  const versions = (await sql`select version, min(created_at) at, max(reason) reason, max(u.name) by from token_tiers t left join "user" u on u.id = t.created_by group by version order by version desc limit 5`) as { version: number; at: string; reason: string; by: string | null }[];
  return (
    <>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Level</th><th className="num">Lifetime tokens</th><th>Description and benefits</th><th className="num">Members</th></tr></thead>
        <tbody>{tiers.map((t, i) => (
          <tr key={t.position}>
            <td><span className="pill" style={{ background: t.color, color: "#fff" }} aria-hidden="true">★</span> <b>{t.name}</b></td>
            <td className="num">{t.threshold.toLocaleString()}{tiers[i + 1] ? `–${(tiers[i + 1]!.threshold - 1).toLocaleString()}` : "+"}</td>
            <td className="small">{t.description || <span className="muted">No description set</span>}<span className="sub">{t.benefits || "No extra benefits configured"}</span></td>
            <td className="num">{(counts[i] ?? 0) + (i === 0 ? noTokens!.n : 0)}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="small muted">Version {tiers[0]?.version} · source: {versions.at(-1)?.reason || "WordPress Snippet 198"}. Levels follow <b>lifetime earned</b> tokens. Counted: earnings, and clawbacks or reversals of earnings. Not counted: spending, refunds of spending, staff adjustments. Newcomer includes {noTokens!.n} members with no ledger entries.</p>
      <form className="filters" method="get"><input type="hidden" name="tab" value="levels" />
        <input name="pm" defaultValue={pm} placeholder="Preview a member: email, username or ID" aria-label="Member preview" style={{ minWidth: 280 }} /><button className="btn-a ghost">Preview member</button></form>
      {pm && (pmUser ? <MemberTokens uid={pmUser.id} name={pmUser.name} /> : <p className="small t-warn">No member found for “{pm}”.</p>)}
      {can(staff, "tiers.manage") && !editing && <p><a className="btn-a ghost sm" href={link(BASE, {}, { tab: "levels", tedit: "1" })}>Edit levels</a></p>}
      {editing && (
        <section className="panel" style={{ boxShadow: "none", marginTop: 12 }}>
          <h3>Edit status levels</h3>
          <form method="get" action={BASE}>
            <input type="hidden" name="tab" value="levels" /><input type="hidden" name="tedit" value="1" /><input type="hidden" name="tprev" value="1" /><input type="hidden" name="return" value={link(BASE, {}, { tab: "levels" })} />
            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Name</th><th>From (lifetime)</th><th>Color</th><th>Description</th><th>Benefits <span className="muted">(only what exists)</span></th></tr></thead>
              <tbody>{Array.from({ length: Math.min(8, Math.max(proposed.length, tiers.length) + 1) }, (_, i) => proposed[i] ?? { name: "", threshold: NaN, color: "#244D3B", description: "", benefits: "" }).map((t, i) => (
                <tr key={i}>
                  <td><input name={`name_${i}`} defaultValue={t.name} maxLength={60} aria-label={`Level ${i + 1} name`} /></td>
                  <td><input name={`threshold_${i}`} defaultValue={Number.isFinite(t.threshold) ? t.threshold : ""} inputMode="numeric" style={{ width: 90 }} aria-label={`Level ${i + 1} threshold`} /></td>
                  <td><input type="color" name={`color_${i}`} defaultValue={t.color} aria-label={`Level ${i + 1} color`} /></td>
                  <td><input name={`description_${i}`} defaultValue={t.description} maxLength={300} aria-label={`Level ${i + 1} description`} /></td>
                  <td><input name={`benefits_${i}`} defaultValue={t.benefits} maxLength={300} aria-label={`Level ${i + 1} benefits`} /></td>
                </tr>
              ))}</tbody></table></div>
            {previewing && (problems.length ? <div className="banner bad small"><ul style={{ margin: 0 }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul></div> : (
              <div className="banner info small"><span><b>Impact:</b> {sorted.map((t, i) => `${t.name}: ${(newCounts[i] ?? 0) + (i === 0 ? noTokens!.n : 0)} members`).join(" · ")}. Currently: {tiers.map((t, i) => `${t.name} ${(counts[i] ?? 0) + (i === 0 ? noTokens!.n : 0)}`).join(" · ")}. Nothing is posted to the ledger; badges follow the new thresholds. WordPress keeps its own thresholds until rewards move.</span></div>
            ))}
            <div className="field"><label htmlFor="tr">Reason for the change</label><input id="tr" name="reason" maxLength={500} /></div>
            <label className="check"><input type="checkbox" name="confirm" /> I&apos;ve read the impact above</label>
            <div className="row-actions"><button className="btn-a ghost">Check and preview impact</button>{previewing && !problems.length && <button className="btn-a" formAction={saveTiers} formMethod="post">Save as new version</button>}<a className="btn-a ghost" href={link(BASE, {}, { tab: "levels" })}>Cancel</a></div>
          </form>
        </section>
      )}
      {versions.length > 1 && <><h3>History</h3><ul className="timeline">{versions.map((v) => <li key={v.version}><b>Version {v.version}</b> · {when(v.at)}{v.by ? ` · ${v.by}` : ""}<span className="sub">{v.reason}</span></li>)}</ul></>}
      <h3>iCount and tokens</h3>
      <p className="small muted">The iCount award (500 tokens) is granted from a completion flag on the member account, never from survey responses. Nothing in this module can read iCount answers, withdrawal codes or response records, and ledger notes for iCount never mention answers.</p>
    </>
  );
}

const limitText = (r: Rule) => `${LIMIT[r.limit_kind] ?? r.limit_kind}${r.limit_value ? ` (${r.limit_value})` : ""}`;

export async function RulesPanel({ sp, staff }: { sp: SP; staff: Staff }) {
  const close = link(BASE, sp, { rules: undefined, rule: undefined, rprev: undefined });
  const [rules, settings] = await Promise.all([currentRules(), tokenSettings()]);
  const sel = rules.find((r) => r.key === sp.rule) ?? null;
  const manage = can(staff, "token_rules.manage");
  const history = sel ? (await sql`select r.version, r.amount, r.limit_kind, r.limit_value, r.enabled, r.effective_from, r.reason, u.name by from token_rules r left join "user" u on u.id = r.created_by where r.key = ${sel.key} order by r.version desc`) as { version: number; amount: number; limit_kind: string; limit_value: number | null; enabled: boolean; effective_from: string; reason: string; by: string | null }[] : [];
  const scheduled = (await sql`select key, version, effective_from from token_rules where effective_from > now() order by effective_from`) as { key: string; version: number; effective_from: string }[];
  const p = (k: string, d: string) => (sp[k] ?? d);
  const previewing = sel && sp.rprev === "1";
  const newAmount = previewing ? Number(p("amount", String(sel.amount))) : null;
  return (
    <aside className="panel drawer" aria-label="Token rules">
      <div className="drawer-h"><div><div className="muted small">Recognition &amp; Tokens</div><h2>Token rules</h2></div><Close href={close} /></div>
      <div className="banner info small"><span>WordPress still awards and spends tokens with its own copy of these rules (Snippets 198, 201, 203, 214). Changes here are versioned and apply to the new app from their effective date; posted entries keep the version they used.</span></div>
      <p className="small">Shared daily cap: <b>{settings.daily_pool_cap}</b> tokens a day across rules marked &quot;Shares the daily cap&quot;. Self-interactions (replying in your own topic, recognising yourself, self-referral) never earn.</p>
      {scheduled.length > 0 && <p className="small t-warn">Scheduled: {scheduled.map((s) => `${s.key} v${s.version} from ${day(s.effective_from)}`).join(", ")}</p>}
      {(["earn", "spend"] as const).map((dir) => (
        <div key={dir}>
          <h3>{dir === "earn" ? "Earning" : "Spending (benefit catalog)"}</h3>
          <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Activity</th><th className="num">Tokens</th><th>Limit</th></tr></thead>
            <tbody>{rules.filter((r) => r.direction === dir).map((r) => (
              <tr key={r.key} className={sel?.key === r.key ? "sel" : undefined}>
                <td><a className="ttl" href={link(BASE, sp, { rule: r.key, rprev: undefined })}>{r.label}</a><span className="sub">v{r.version} · from {day(r.effective_from)}{r.enabled ? "" : " · off"}</span></td>
                <td className="num">{r.amount}</td>
                <td className="small">{limitText(r)}</td>
              </tr>
            ))}</tbody></table></div>
        </div>
      ))}
      {sel && (
        <>
          <h3>{sel.label}</h3>
          <dl className="kv">
            <dt>Eligibility</dt><dd>{sel.eligibility || "—"}</dd><dt>Exceptions</dt><dd>{sel.exceptions || "—"}</dd><dt>Reversal</dt><dd>{sel.reversal || "—"}</dd>
            <dt>Source</dt><dd>{sel.source}{sel.reason ? ` · ${sel.reason}` : ""}</dd>
          </dl>
          {manage ? (
            <form method="get" action={BASE}>
              <input type="hidden" name="tab" value="levels" /><input type="hidden" name="rules" value="1" /><input type="hidden" name="rule" value={sel.key} /><input type="hidden" name="rprev" value="1" />
              <input type="hidden" name="key" value={sel.key} /><input type="hidden" name="return" value={link(BASE, {}, { tab: "levels", rules: "1", rule: sel.key })} />
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="ra">Tokens</label><input id="ra" name="amount" inputMode="numeric" defaultValue={p("amount", String(sel.amount))} /></div>
                <div className="field"><label htmlFor="rl">Limit</label><select id="rl" name="limit_kind" defaultValue={p("limit_kind", sel.limit_kind)}>{Object.entries(LIMIT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                <div className="field"><label htmlFor="rv">Limit value</label><input id="rv" name="limit_value" inputMode="numeric" defaultValue={p("limit_value", sel.limit_value == null ? "" : String(sel.limit_value))} /></div>
                <div className="field"><label htmlFor="re">Effective from</label><input id="re" type="date" name="effective_from" defaultValue={p("effective_from", new Date().toISOString().slice(0, 10))} /></div>
              </div>
              <div className="field"><label htmlFor="rel">Eligibility</label><input id="rel" name="eligibility" defaultValue={p("eligibility", sel.eligibility)} maxLength={500} /></div>
              <div className="field"><label htmlFor="rex">Exceptions</label><input id="rex" name="exceptions" defaultValue={p("exceptions", sel.exceptions)} maxLength={500} /></div>
              <div className="field"><label htmlFor="rrv">Reversal policy</label><input id="rrv" name="reversal" defaultValue={p("reversal", sel.reversal)} maxLength={500} /></div>
              <label className="check"><input type="checkbox" name="enabled" defaultChecked={(sp.rprev === "1" ? sp.enabled === "on" : sel.enabled)} /> Enabled</label>
              <div className="field"><label htmlFor="rr">Reason for the change</label><input id="rr" name="reason" defaultValue={p("reason", "")} maxLength={500} /></div>
              {previewing && <div className="banner info small"><span><b>Preview:</b> {sel.label}: {sel.amount} → {Number.isFinite(newAmount) ? newAmount : "?"} tokens; limit {limitText(sel)} → {LIMIT[p("limit_kind", sel.limit_kind)]}{p("limit_value", "") ? ` (${p("limit_value", "")})` : ""}; {sp.enabled === "on" ? "enabled" : "disabled"}; from {p("effective_from", "today")}. Applies to new awards only.</span></div>}
              <div className="row-actions"><button className="btn-a ghost">Preview change</button>{previewing && <button className="btn-a" formAction={saveRule} formMethod="post">Activate as version {sel.version + 1}</button>}</div>
            </form>
          ) : <p className="small muted">Changing rules needs the Manage Reward Rules permission.</p>}
          <h3>Versions</h3>
          <ul className="timeline">{history.map((h) => <li key={h.version}><b>v{h.version}</b> · {h.amount} tokens · {LIMIT[h.limit_kind]}{h.limit_value ? ` (${h.limit_value})` : ""}{h.enabled ? "" : " · off"} · from {day(h.effective_from)}{h.by ? ` · ${h.by}` : ""}<span className="sub">{h.reason}</span></li>)}</ul>
        </>
      )}
    </aside>
  );
}
