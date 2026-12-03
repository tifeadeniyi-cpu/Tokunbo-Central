import { Fragment } from "react";
import { sql } from "@/lib/db";
import { can, PRESETS, type Staff } from "@/lib/admin/permissions";
import { when, day } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, AFRICA, countryName } from "@/lib/admin/icount";
import { surveyAction, taxonomyAction, consentAction, saveRule } from "./actions";

type SP = Record<string, string | undefined>;
type Q = { key: string; label: string; type: string; required: boolean; reporting: boolean; order: number; help?: string; options?: string[]; max?: number; max_select?: number };
type SV = { key: string; state: string; description: string; definition: { questions: Q[] }; consent_version: string; effective_from: string | null; effective_to: string | null; based_on: string | null; n: number };

const SECTIONS: [string, string, string][] = [
  ["versions", "Survey versions", "Drafts, the active version and history"], ["questions", "Questions", "Wording, options and reporting use"],
  ["taxonomy", "Location taxonomy", "Countries, roots and city spellings"], ["rules", "Quality rules", "Checks, thresholds and behavior"],
  ["consent", "Consent & notices", "Participant-facing text, versioned"], ["retention", "Retention", "Periods read from settings"],
  ["reward", "Reward integration", "Token proof of participation"], ["access", "Access & permissions", "Who can do what in iCount"],
];
const STATE: Record<string, [string, string]> = { draft: ["Draft", "warn"], active: ["Active", "ok"], retired: ["Retired", "muted"] };

export async function SurveySettings({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const sec = SECTIONS.some(([s]) => s === sp.sec) ? sp.sec! : "versions";
  return (
    <div className="ic-set">
      <nav className="panel ic-setnav" aria-label="Settings sections">{SECTIONS.map(([s, l, d]) => (
        <a key={s} href={link(BASE, { tab: "settings" }, { sec: s })} aria-current={sec === s ? "page" : undefined}><b>{l}</b><span>{d}</span></a>))}</nav>
      <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
        {sec === "versions" && <Versions staff={staff} here={here} />}
        {sec === "questions" && <Questions staff={staff} sp={sp} here={here} />}
        {sec === "taxonomy" && <Taxonomy staff={staff} here={here} />}
        {sec === "rules" && <Rules staff={staff} here={here} />}
        {sec === "consent" && <Consent staff={staff} here={here} />}
        {sec === "retention" && <RetentionCfg />}
        {sec === "reward" && <Reward />}
        {sec === "access" && <Access />}
      </div>
    </div>
  );
}

const versionsQ = async () => (await sql`select v.key, v.state, v.description, v.definition, v.consent_version, v.effective_from, v.effective_to, v.based_on,
  (select count(*)::int from icount.responses r where r.survey_version = v.key and r.withdrawn_at is null) n from icount.survey_versions v order by v.created_at desc`) as SV[];

async function Versions({ staff, here }: { staff: Staff; here: string }) {
  const vs = await versionsQ();
  return (
    <section className="panel">
      <div className="panel-h"><div><h2>Survey versions</h2><span className="small muted">Active and retired versions are immutable. Changes start as a new draft.</span></div>
        {can(staff, "icount.survey_edit") && <form action={surveyAction}><input type="hidden" name="return" value={here} /><button className="btn-a sm" name="op" value="new"><Icon name="plus" size={14} /> New draft from active</button></form>}</div>
      <div className="banner small"><Icon name="alert" size={16} /><span>The live form is still the WordPress iCount page. Activating a version here sets which definition reporting and quality checks use; it doesn&apos;t change the public form until the form moves to this app.</span></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Version</th><th>State</th><th>Description</th><th className="num">Responses</th><th>Effective</th><th>Consent</th><th /></tr></thead>
        <tbody>{vs.map((v) => (
          <tr key={v.key}><td><b>{v.key}</b>{v.based_on && <span className="sub">from {v.based_on}</span>}</td><td><span className={`pill ${STATE[v.state]?.[1]}`}>{STATE[v.state]?.[0]}</span></td>
            <td>{v.description}</td><td className="num">{v.n}</td><td className="small">{v.effective_from ? `${day(v.effective_from)}${v.effective_to ? ` – ${day(v.effective_to)}` : " – now"}` : "—"}</td><td className="small">{v.consent_version || "—"}</td>
            <td><a className="btn-a ghost sm" href={link(BASE, { tab: "settings" }, { sec: "questions", v: v.key })}>{v.state === "draft" ? "Edit" : "View"}</a></td></tr>
        ))}</tbody></table></div>
      {vs.filter((v) => v.state === "draft").map((v) => can(staff, "icount.survey_activate") && (
        <form key={v.key} action={surveyAction} className="ic-activate"><input type="hidden" name="return" value={here} /><input type="hidden" name="v" value={v.key} />
          <b>Activate {v.key}</b><label className="small"><input type="checkbox" name="ack" /> I understand the live form is still on WordPress and existing answers keep their version.</label>
          <button className="btn-a sm" name="op" value="activate">Validate and activate</button></form>
      ))}
    </section>
  );
}

async function Questions({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const vs = await versionsQ();
  const v = vs.find((x) => x.key === sp.v) ?? vs.find((x) => x.state === "active") ?? vs[0];
  if (!v) return <section className="panel empty"><b>No survey version yet.</b></section>;
  const edit = v.state === "draft" && can(staff, "icount.survey_edit");
  const qs = [...v.definition.questions].sort((a, b) => a.order - b.order);
  return (
    <section className="panel">
      <div className="panel-h"><div><h2>Questions · {v.key} <span className={`pill ${STATE[v.state]?.[1]}`}>{STATE[v.state]?.[0]}</span></h2><span className="small muted">{edit ? "Draft: edits are saved to this version only." : "Read-only. Create a draft to change wording or options."}</span></div>
        <form method="get" className="filters"><input type="hidden" name="tab" value="settings" /><input type="hidden" name="sec" value="questions" />
          <select name="v" defaultValue={v.key} aria-label="Version">{vs.map((x) => <option key={x.key} value={x.key}>{x.key} · {STATE[x.state]?.[0]}</option>)}</select><button className="btn-a ghost sm">Show</button></form></div>
      <div style={{ display: "grid", gap: 12 }}>{qs.map((q) => edit ? (
        <form key={q.key} action={surveyAction} className="ic-q"><input type="hidden" name="return" value={here} /><input type="hidden" name="v" value={v.key} /><input type="hidden" name="q" value={q.key} /><input type="hidden" name="op" value="question" />
          <div className="ic-q-h"><code>{q.key}</code><span className="pill muted">{q.type}</span></div>
          <label className="small">Label<input name="label" defaultValue={q.label} /></label>
          <label className="small">Help text<input name="help" defaultValue={q.help ?? ""} /></label>
          {q.options && <label className="small">Options, one per line<textarea name="options" rows={Math.min(8, q.options.length + 1)} defaultValue={q.options.join("\n")} /></label>}
          <span className="row-actions small"><label><input type="checkbox" name="required" defaultChecked={q.required} /> Required</label><label><input type="checkbox" name="reporting" defaultChecked={q.reporting} /> Used in reporting</label>
            <label>Order <input name="order" type="number" min={1} max={50} defaultValue={q.order} style={{ width: 64 }} /></label><button className="btn-a ghost sm">Save question</button></span>
        </form>
      ) : (
        <div key={q.key} className="ic-q"><div className="ic-q-h"><code>{q.key}</code><span className="pill muted">{q.type}</span>{q.required && <span className="pill">Required</span>}{q.reporting && <span className="pill ok">Reporting</span>}</div>
          <b>{q.label}</b>{q.help && <span className="small muted">{q.help}</span>}
          {q.options && <span className="small">Options: {q.options.join(" · ")}</span>}{q.max_select && <span className="small">Up to {q.max_select} selections</span>}{q.max && <span className="small">At most {q.max} characters</span>}</div>
      ))}</div>
      <p className="small muted">Changing an option label in a draft doesn&apos;t rewrite past answers: reports map answers through the version they were given under.</p>
    </section>
  );
}

async function Taxonomy({ staff, here }: { staff: Staff; here: string }) {
  const tax = (await sql`select kind, code, deprecated, mapping_version, updated_at from icount.taxonomy where kind in ('country','roots') order by kind, code`) as { kind: string; code: string; deprecated: boolean; mapping_version: number; updated_at: string }[];
  const aliases = (await sql`select country, alias, city, mapping_version, created_at from icount.city_aliases order by created_at desc limit 50`) as { country: string; alias: string; city: string; mapping_version: number; created_at: string }[];
  const edit = can(staff, "icount.survey_edit");
  const dep = tax.filter((t) => t.deprecated);
  return (
    <>
      <section className="panel">
        <div className="panel-h"><div><h2>City spellings</h2><span className="small muted">Map spellings participants typed to one city. Counts are shown only at 10 or more.</span></div></div>
        {edit && <form action={taxonomyAction} className="filters"><input type="hidden" name="return" value={here} /><input type="hidden" name="op" value="alias" />
          <input name="country" placeholder="Country code (US)" maxLength={2} style={{ width: 130 }} aria-label="Country code" /><input name="alias" placeholder="Spelling as entered" aria-label="Spelling" /><input name="city" placeholder="Canonical city" aria-label="Canonical city" />
          <button className="btn-a sm">Save mapping</button></form>}
        {aliases.length === 0 ? <p className="small muted">No mappings yet. Cities are grouped by trimmed, case-insensitive spelling.</p> : (
          <div className="tbl-wrap"><table className="tbl small"><thead><tr><th>Country</th><th>Spelling</th><th>Maps to</th><th>Mapping</th><th>Saved</th></tr></thead>
            <tbody>{aliases.map((a) => <tr key={a.country + a.alias}><td>{countryName(a.country)}</td><td>{a.alias}</td><td>{a.city}</td><td>v{a.mapping_version}</td><td>{day(a.created_at)}</td></tr>)}</tbody></table></div>
        )}
      </section>
      <section className="panel">
        <div className="panel-h"><div><h2>Countries &amp; roots</h2><span className="small muted">Countries of residence accept any ISO country. Roots accept the {AFRICA.length} African countries. Deprecating a code makes new check runs flag it; past answers aren&apos;t changed.</span></div></div>
        {edit && <form action={taxonomyAction} className="filters"><input type="hidden" name="return" value={here} />
          <select name="kind" aria-label="List"><option value="country">Country of residence</option><option value="roots">Roots</option></select><input name="code" placeholder="ISO code" maxLength={2} style={{ width: 100 }} aria-label="ISO code" />
          <button className="btn-a ghost sm" name="op" value="deprecate">Deprecate</button><button className="btn-a ghost sm" name="op" value="restore">Restore</button></form>}
        {dep.length === 0 ? <p className="small muted">No deprecated codes.</p> : <ul className="list">{dep.map((t) => <li key={t.kind + t.code}><span className="grow"><b>{countryName(t.code)} ({t.code})</b><span>{t.kind === "roots" ? "Roots" : "Residence"} · deprecated · mapping v{t.mapping_version} · {day(t.updated_at)}</span></span></li>)}</ul>}
      </section>
    </>
  );
}

async function Rules({ staff, here }: { staff: Staff; here: string }) {
  const rules = (await sql`select distinct on (key) key, version, name, description, category, severity, behavior, enabled, params, effective_at, change_reason from icount.rules order by key, version desc`) as
    { key: string; version: number; name: string; description: string; category: string; severity: string; behavior: string; enabled: boolean; params: { window_minutes?: number }; effective_at: string; change_reason: string }[];
  const edit = can(staff, "icount.rules");
  return (
    <section className="panel">
      <div className="panel-h"><div><h2>Quality rules</h2><span className="small muted">Each change is saved as a new rule version with a reason. Preview shows how many responses it would flag before you save.</span></div></div>
      <div style={{ display: "grid", gap: 12 }}>{rules.map((r) => (
        <form key={r.key} action={saveRule} className="ic-q"><input type="hidden" name="return" value={here} /><input type="hidden" name="key" value={r.key} />
          <div className="ic-q-h"><b>{r.name}</b><span className="pill muted">v{r.version}</span><span className={`pill ${r.enabled ? "ok" : "muted"}`}>{r.enabled ? "On" : "Off"}</span></div>
          <span className="small muted">{r.description}{r.change_reason ? ` · Last change: ${r.change_reason}` : ""} · since {when(r.effective_at)}</span>
          {edit ? <>
            <span className="row-actions small">
              <label><input type="checkbox" name="enabled" defaultChecked={r.enabled} /> Enabled</label>
              <label>Behavior <select name="behavior" defaultValue={r.behavior}><option value="hold">Hold from aggregates until reviewed</option><option value="flag">Flag only</option></select></label>
              <label>Severity <select name="severity" defaultValue={r.severity}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
              {r.key === "similar_submissions" && <label>Window (minutes) <input name="window" type="number" min={1} max={1440} defaultValue={r.params.window_minutes ?? 30} style={{ width: 80 }} /></label>}
            </span>
            <span className="row-actions"><input name="reason" placeholder="Why this changes (required to save)" aria-label="Reason" style={{ flex: 1, minWidth: 200 }} />
              <button className="btn-a ghost sm" name="op" value="preview">Preview impact</button><button className="btn-a sm" name="op" value="save">Save new version</button></span>
          </> : <span className="small">{r.behavior === "hold" ? "Holds responses from aggregates until reviewed" : "Flags only"} · severity {r.severity}{r.params.window_minutes ? ` · window ${r.params.window_minutes} min` : ""}</span>}
        </form>
      ))}</div>
      <p className="small muted">Duplicate detection compares answers and timing only. It never uses member accounts, IP addresses or device fingerprints.</p>
    </section>
  );
}

async function Consent({ staff, here }: { staff: Staff; here: string }) {
  const rows = (await sql`select distinct on (kind) kind, version, body, created_at from icount.consent_texts order by kind, created_at desc`) as { kind: string; version: string; body: string; created_at: string }[];
  const KINDS: [string, string][] = [["participation", "Participation notice"], ["data_use", "How answers are used"], ["optional_contact", "Optional contact"], ["withdrawal", "Withdrawal"], ["public_limits", "Limits of public results"]];
  const edit = can(staff, "icount.survey_edit");
  return (
    <section className="panel">
      <div className="panel-h"><div><h2>Consent &amp; notices</h2><span className="small muted">Saving creates a new consent version. Responses keep the consent they were given under (imported responses: wp-2026-10, the WordPress text).</span></div></div>
      <div style={{ display: "grid", gap: 12 }}>{KINDS.map(([k, l]) => { const r = rows.find((x) => x.kind === k); return (
        <form key={k} action={consentAction} className="ic-q"><input type="hidden" name="return" value={here} /><input type="hidden" name="kind" value={k} />
          <div className="ic-q-h"><b>{l}</b>{r ? <span className="pill muted">{r.version} · {day(r.created_at)}</span> : <span className="pill warn">Not recorded here yet</span>}</div>
          {edit ? <><textarea name="body" rows={3} defaultValue={r?.body ?? ""} aria-label={l} /><span className="row-actions"><button className="btn-a ghost sm">Save as new version</button></span></> : <p className="small">{r?.body ?? "Not recorded."}</p>}
        </form>); })}</div>
      <p className="small muted">The word &quot;anonymous&quot; is refused: responses keep a withdrawal verifier and an internal reference, so that claim wouldn&apos;t be accurate.</p>
    </section>
  );
}

async function RetentionCfg() {
  const cfg = (await sql`select key, (value #>> '{}') v, updated_at from admin_settings where key like 'icount_%' order by key`) as { key: string; v: string; updated_at: string }[];
  const L: Record<string, string> = { icount_backup_days: "Backups", icount_job_data_days: "Temporary job data", icount_quality_meta_days: "Quality-case metadata" };
  return (
    <section className="panel">
      <h2>Retention</h2>
      <dl className="kv">{Object.entries(L).map(([k, l]) => { const c = cfg.find((x) => x.key === k); return <Fragment key={k}><dt>{l}</dt><dd>{c ? `${c.v} days · set ${day(c.updated_at)}` : <span className="muted">Not configured</span>}</dd></Fragment>; })}</dl>
      <p className="small">Change these in <a href={link(BASE, { tab: "privacy" }, { sub: "retention" })}>Privacy &amp; Withdrawals → Retention</a>, where each change is logged with its source.</p>
    </section>
  );
}

function Reward() {
  return (
    <section className="panel">
      <div className="panel-h"><h2>Reward integration</h2><span className="pill bad"><Icon name="alert" size={12} />Requires redesign · not connected</span></div>
      <p>No tokens are awarded for iCount participation from this app, and the WordPress survey code has no award step either.</p>
      <p className="small">A safe design has to keep the token ledger free of survey answers, roots, location, withdrawal credentials and response references. That needs a one-time proof issued at submission that the member redeems separately, so staff can&apos;t link a member to a response. Until that exists, the integration stays off.</p>
      <ul className="list small">
        <li><span className="grow"><b>Ledger contents</b><span>Member, amount, reason &quot;iCount participation&quot;, date. Nothing else.</span></span></li>
        <li><span className="grow"><b>Withdrawal</b><span>Withdrawing a response doesn&apos;t claw back a reward, because doing so would require the link we&apos;re avoiding.</span></span></li>
        <li><span className="grow"><b>Duplicate rewards</b><span>Blocked by redeeming each proof once, not by matching responses to members.</span></span></li>
      </ul>
    </section>
  );
}

async function Access() {
  const holders = (await sql`select r.preset, u.name, r.expires_at from admin_staff_roles r join "user" u on u.id = r.user_id where r.preset in ('privacy','icount_analyst') and (r.expires_at is null or r.expires_at > now()) order by r.preset, u.name`) as { preset: string; name: string; expires_at: string | null }[];
  const P = (["privacy", "icount_analyst"] as const).map((k) => [k, PRESETS[k]] as const);
  return (
    <section className="panel">
      <h2>Access &amp; permissions</h2>
      <div className="banner small"><Icon name="shield" size={16} /><span>The Owner role doesn&apos;t include iCount privacy permissions. Access comes only from the iCount presets below, and granting them needs the iCount permissions capability.</span></div>
      <div className="tbl-wrap"><table className="tbl small"><thead><tr><th>Preset</th><th>Permissions</th><th>Held by</th></tr></thead>
        <tbody>{P.map(([k, p]) => <tr key={k}><td><b>{p.label}</b></td><td>{p.caps.filter((c) => c.startsWith("icount.")).map((c) => c.slice(7)).join(", ")}</td>
          <td>{holders.filter((h) => h.preset === k).map((h) => `${h.name}${h.expires_at ? ` (until ${day(h.expires_at)})` : ""}`).join(", ") || <span className="muted">Nobody</span>}</td></tr>)}</tbody></table></div>
      <ul className="list small" style={{ marginTop: 10 }}>
        <li><span className="grow"><b>Separation of duties</b><span>The person who prepared a release can&apos;t approve it.</span></span></li>
        <li><span className="grow"><b>Restricted evidence</b><span>Response-level comparison needs the evidence capability and is logged on every view.</span></span></li>
        <li><span className="grow"><b>Search</b><span>Global admin search never indexes survey answers, credentials or quality evidence.</span></span></li>
      </ul>
      <p className="small">Grant or remove presets in <a href="/manage/settings/">Settings → Staff &amp; roles</a>.</p>
    </section>
  );
}
