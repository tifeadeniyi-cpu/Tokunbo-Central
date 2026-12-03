import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { EMBLEM } from "@/components/admin/brand";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSettings, EFFECTS, ZONES, CURRENCIES, DATE_FORMATS, LANGUAGES, IDENTITY_FALLBACK, type Identity, type Regional, type Maintenance } from "@/lib/admin/config";
import { team } from "@/lib/admin/grants";
import { saveSection, setMaintenance } from "./config-actions";
import { Effect, Health, type HealthRow } from "./ui";

type SP = Record<string, string | undefined>;
const R = "/manage/settings/";

const ASSETS: [string, string, string, string][] = [
  ["Primary logo", "/wp-content/uploads/2026/12/tokunbo-central-logo-2026-12.png", "Site header, footer, branded emails, ticket emails", "WordPress Code Snippets 84, 127, 125, 185"],
  ["App icon / favicon", "/wp-content/uploads/2026/12/tc-icon-2026-12-192.png", "Browser tab, home-screen icon, web app manifest", "WordPress site icon and Snippet 128; this app's layout"],
  ["Apple touch icon", "/wp-content/uploads/2026/12/tc-icon-2026-12-180.png", "iOS home screen", "This app's layout"],
  ["Social-sharing image", "", "Link previews when no page image exists", "WordPress option tc_default_og (Snippet 22)"],
  ["Admin emblem", "inline", "This admin portal", "Built into the app"],
];

export async function General({ staff, sp }: { staff: Staff; sp: SP }) {
  const s = await getSettings(["platform_identity", "reporting_timezone", "regional_defaults", "attribution_default", "maintenance"]);
  const id = (s.platform_identity?.value as Identity) ?? IDENTITY_FALLBACK;
  const tz = (s.reporting_timezone?.value as string) ?? "UTC";
  const rg = (s.regional_defaults?.value as Regional) ?? { language: "en", currency: "USD", date_format: "MMM d, yyyy", time_format: "12h" };
  const attr = (s.attribution_default?.value as string) ?? "anonymous";
  const m = (s.maintenance?.value as Maintenance) ?? { on: false, message: "", areas: "all_public" };
  const sys = can(staff, "settings.system");
  const v = JSON.stringify(Object.fromEntries(Object.entries(s).map(([k, r]) => [k, r?.version ?? 0])));
  const [mine] = (await sql`select value #>> '{}' tz from admin_preferences where user_id = ${staff.id} and key = 'timezone'`) as { tz: string }[];
  const dis = !sys;
  return (
    <div className="set-grid">
      <div className="set-main">
        {!sys && <div className="banner info small"><Icon name="lock" size={16} /><span>You can view these settings. Changing them needs the System Settings permission.</span></div>}
        <SettingsForm action={saveSection} disabled={dis} note={sys ? "Saves identity, regional and publishing together" : undefined}>
          <input type="hidden" name="_section" value="identity,regional,publishing" /><input type="hidden" name="_v" value={v} />
          <section className="panel set-panel">
            <div className="set-h"><div><h2>Platform identity</h2><p>Public-facing details used across Tokunbo Central.</p></div><span className="pill muted">Platform-wide</span></div>
            <div className="set-identity">
              <div className="set-brand">
                <span className="set-logo"><img src={EMBLEM} alt="" width={64} height={64} /></span>
                <div><b>Brand assets</b><a className="btn-a ghost sm" href={link(R, { tab: "general" }, { assets: sp.assets ? undefined : "1" })}>{sp.assets ? "Hide assets" : "Manage assets"}</a></div>
              </div>
              <div className="set-fields g2">
                <div className="fld"><label htmlFor="name">Platform name</label><input id="name" name="name" defaultValue={id.name} disabled={dis} maxLength={80} required aria-describedby="name-h" /><span id="name-h" className="help">Page titles: “Page – {id.name}”</span></div>
                <div className="fld"><label htmlFor="url">Website</label><input id="url" name="url" type="url" defaultValue={id.url} disabled={dis} required aria-describedby="url-h" /><span id="url-h" className="help">Canonical address for links and previews</span></div>
                <div className="fld span2"><label htmlFor="tagline">Tagline</label><input id="tagline" name="tagline" defaultValue={id.tagline} disabled={dis} maxLength={120} /></div>
                <div className="fld span2"><label htmlFor="description">Platform description</label><textarea id="description" name="description" rows={3} defaultValue={id.description} disabled={dis} maxLength={300} aria-describedby="desc-h" /><span id="desc-h" className="help">Default search and sharing description. Keep personal names out: this text is public.</span></div>
              </div>
            </div>
            <Effect k="platform_identity" />
            {sp.assets && <div className="set-assets">
              <div className="banner small"><Icon name="alert" size={16} /><span><b>Uploads aren&apos;t available yet.</b> The app has no file storage connected (for example Vercel Blob), and most logos are hard-coded in WordPress Code Snippets. Replacing an asset still means updating it on WordPress. This list shows where each one is used.</span></div>
              <div className="tbl-wrap"><table className="tbl small"><thead><tr><th>Asset</th><th>Preview</th><th>Used in</th><th>Managed in</th></tr></thead>
                <tbody>{ASSETS.map(([n, src, use, where]) => <tr key={n}><td><b>{n}</b></td><td>{src === "inline" ? <img src={EMBLEM} alt="" width={32} height={32} /> : src ? <img src={src} alt="" style={{ maxHeight: 32, maxWidth: 120, objectFit: "contain" }} /> : <span className="muted">Not shown here</span>}</td><td>{use}</td><td>{where}</td></tr>)}</tbody></table></div>
              <p className="small muted">Asset files carry no uploader names or account details. Light and dark variants: only the light set exists today.</p>
            </div>}
          </section>

          <section className="panel set-panel">
            <div className="set-h"><div><h2>Regional defaults</h2><p>Defaults for admin displays and new records.</p></div><span className="pill muted">Platform-wide</span></div>
            <div className="set-fields g2">
              <div className="fld"><label htmlFor="language">Default language</label><select id="language" name="language" defaultValue={rg.language} disabled={dis}>{LANGUAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><span className="help">The site is English-only today</span></div>
              <div className="fld"><label htmlFor="timezone">Admin timezone</label><select id="timezone" name="timezone" defaultValue={tz} disabled={dis} aria-describedby="tz-h">{ZONES.map((z) => <option key={z}>{z}</option>)}</select>
                <span id="tz-h" className="help">Your own: {mine?.tz ? mine.tz : "uses this default"} · <a href={link(R, { tab: "notifications" }, { sec: "mine" })}>change yours</a></span></div>
              <div className="fld"><label htmlFor="currency">Reporting currency</label><select id="currency" name="currency" defaultValue={rg.currency} disabled={dis}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select><span className="help">Display default only. No conversion.</span></div>
              <div className="fld"><label htmlFor="date_format">Date format</label><select id="date_format" name="date_format" defaultValue={rg.date_format} disabled={dis}>{DATE_FORMATS.map(([k, ex]) => <option key={k} value={k}>{ex}</option>)}</select></div>
              <div className="fld"><label htmlFor="time_format">Time format</label><select id="time_format" name="time_format" defaultValue={rg.time_format} disabled={dis}><option value="12h">12-hour (3:45 PM)</option><option value="24h">24-hour (15:45)</option></select></div>
              <div className="fld"><span className="lbl">Example now</span><span className="set-preview">{new Date().toLocaleString("en-US", { timeZone: tz, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: rg.time_format !== "24h" })} · {tz}</span></div>
            </div>
            <p className="small muted set-note"><Icon name="info" size={14} /> Event timezones and transaction currencies stay explicit on each record. Changing a default never rewrites historical timestamps or amounts.</p>
            <Effect k="reporting_timezone" /><Effect k="regional_defaults" />
          </section>

          <section className="panel set-panel">
            <div className="set-h"><div><h2>Publishing preferences</h2><p>Defaults for new public submissions.</p></div><span className="pill muted">Platform-wide</span></div>
            <ul className="set-switches">
              <li><span><b>Require review for public submissions</b><span>Every module routes new public submissions to the Approval Inbox; this is built into each module and can&apos;t be switched off here. Consent, safety and specialist reviews always apply.</span>
                <span className="small"><a href="/manage/inbox/">Approval Inbox</a> · <a href="/manage/directory/">Directory</a> · <a href="/manage/jobs/">Jobs</a> · <a href="/manage/events/">Events</a> · <a href="/manage/gigs/">Gigs</a> · <a href="/manage/artists/">Artists</a></span></span>
                <label className="switch locked" title="Always on"><input type="checkbox" checked disabled readOnly aria-label="Require review for public submissions (always on)" /><i /></label></li>
              <li><span><b>Show author attribution by default</b><span>For new records only. A contributor&apos;s own consent and visibility choice always wins, and changing this never reveals anyone already anonymous.</span></span>
                <input type="hidden" name="attribution" value="anonymous" />
                <label className="switch"><input type="checkbox" name="attribution" value="shown" defaultChecked={attr === "shown"} disabled={dis} aria-label="Show author attribution by default" /><i /></label></li>
              <li><span><b>Public maintenance page</b><span>{m.on ? "On: public pages show the maintenance notice." : "Off."} Restricted to platform administrators; changes need a typed confirmation and are recorded.</span>
                {sys && <a className="small" href={link(R, { tab: "general" }, { maint: "1" })}>{m.on ? "Turn off…" : "Turn on…"}</a>}</span>
                <span className={`pill ${m.on ? "bad" : "muted"}`}>{m.on ? "On" : "Off"}</span></li>
            </ul>
            <Effect k="attribution_default" />
          </section>
        </SettingsForm>

        {sp.maint && sys && (
          <section className="panel set-panel" id="maintenance">
            <div className="set-h"><div><h2>{m.on ? "Turn off maintenance mode" : "Turn on maintenance mode"}</h2><p>Affects every public page on tokunbocentral.com, including pages WordPress still serves. The portal (/manage), sign-in and staff invitations keep working.</p></div><span className="pill bad">Immediate action</span></div>
            <form action={setMaintenance} className="set-fields">
              <input type="hidden" name="return" value={`${R}?tab=general&maint=1`} /><input type="hidden" name="to" value={m.on ? "off" : "on"} /><input type="hidden" name="version" value={s.maintenance?.version ?? 0} />
              <div className="fld"><label htmlFor="mmsg">Message visitors see</label><textarea id="mmsg" name="message" rows={2} defaultValue={m.message} maxLength={400} /></div>
              <p className="small"><a href="/maintenance/" target="_blank" rel="noopener">Preview the maintenance page</a> (shows the saved message)</p>
              <div className="fld"><label htmlFor="mreason">Reason (recorded)</label><input id="mreason" name="reason" /></div>
              <div className="fld"><label htmlFor="mconfirm">Type <b>{m.on ? "TURN OFF MAINTENANCE" : "TURN ON MAINTENANCE"}</b> to confirm</label><input id="mconfirm" name="confirm" autoComplete="off" /></div>
              <div className="row-actions"><button className={`btn-a ${m.on ? "" : "wine"}`}>{m.on ? "Turn off maintenance mode" : "Turn on maintenance mode"}</button><a className="btn-a ghost" href={`${R}?tab=general`}>Cancel</a></div>
            </form>
            <Effect k="maintenance" />
          </section>
        )}
      </div>
      <aside className="set-side"><Summaries staff={staff} /></aside>
    </div>
  );
}

async function Summaries({ staff }: { staff: Staff }) {
  const people = await team();
  const active = people.filter((p) => p.state === "active" && p.caps.has("portal.view"));
  const [x] = (await sql`select (select count(*)::int from admin_invites where status = 'pending' and expires_at > now()) invites,
    (select max(ran_at) from admin_job_runs) job_last, (select bool_and(ok) from (select ok from admin_job_runs order by ran_at desc limit 6) t) job_ok,
    (select max(checked_at) from admin_integration_checks) checked, (select (value #>> '{}')::int from admin_settings where key = 'admin_idle_minutes') idle`) as { invites: number; job_last: string | null; job_ok: boolean | null; checked: string | null; idle: number | null }[];
  const [last] = (await sql`select at, actor_label, action, object_id, reason from admin_audit where action like 'settings.%' or action like 'staff.%' or action like 'plans.%' or action like 'integration.%' or action like 'security.%' order by at desc limit 1`) as { at: string; actor_label: string; action: string; object_id: string; reason: string }[];
  const jobAge = x!.job_last ? (Date.now() - new Date(x!.job_last).getTime()) / 60000 : null;
  const rows: HealthRow[] = [
    ["Email delivery", "mail", process.env.RESEND_API_KEY || process.env.POSTMARK_TOKEN || process.env.SMTP_URL ? ["unknown", "Credential set; no delivery check yet"] : ["not_configured", "No email provider connected to this app"]],
    ["Payment provider", "card", process.env.STRIPE_SECRET_KEY ? ["unknown", "Credential set; no check yet"] : ["not_configured", "Checkout still runs on WordPress"]],
    ["Background jobs", "gear", jobAge == null ? ["unknown", "No runs recorded yet"] : jobAge > 30 ? ["disconnected", `Last run ${Math.round(jobAge)} min ago`] : x!.job_ok === false ? ["degraded", "A recent run failed"] : ["connected", `Last run ${Math.max(0, Math.round(jobAge))} min ago`]],
  ];
  return (
    <>
      <section className="panel set-card">
        <h2><Icon name="pulse" size={20} /> Workspace health</h2>
        <Health rows={rows} />
        <p className="small muted">Last checked {x!.checked ? when(x!.checked) : "never"}. States come from real checks; nothing is assumed connected.</p>
        <a className="set-more" href={link(R, {}, { tab: "integrations" })}>Manage integrations <Icon name="arrow" size={14} /></a>
      </section>
      <section className="panel set-card">
        <h2><Icon name="users" size={20} /> Team &amp; access</h2>
        <div className="set-team">
          <span className="set-avatars">{active.slice(0, 3).map((p) => <span key={p.id} title={p.name}>{p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>)}</span>
          <span><b>{active.length} active administrator{active.length === 1 ? "" : "s"}</b><span className="small muted">{x!.invites} pending invitation{x!.invites === 1 ? "" : "s"}</span></span>
        </div>
        <a className="set-more" href={link(R, {}, { tab: "team" })}>Manage team <Icon name="arrow" size={14} /></a>
      </section>
      <section className="panel set-card">
        <h2><Icon name="shield" size={20} /> Configuration safeguards</h2>
        <ul className="set-checks">
          <li className="ok"><Icon name="check" size={16} /> Sensitive changes are audited (append-only log)</li>
          <li className="ok"><Icon name="check" size={16} /> Permissions enforced by role on the server</li>
          <li className="ok"><Icon name="check" size={16} /> iCount privacy settings <a href="/manage/icount/?tab=settings">managed separately</a></li>
          <li className={x!.idle ? "ok" : "warn"}><Icon name={x!.idle ? "check" : "alert"} size={16} /> Inactivity timeout {x!.idle ? `${x!.idle} min` : "off"}</li>
          <li className="warn"><Icon name="alert" size={16} /> Multi-factor sign-in not available yet</li>
        </ul>
        <a className="set-more" href={link(R, {}, { tab: "security" })}>Open security settings <Icon name="arrow" size={14} /></a>
      </section>
      <section className="panel set-card">
        <h2><Icon name="calendar" size={20} /> Last configuration update</h2>
        {last ? <p><b>{when(last.at)} · {last.actor_label}</b><span className="small muted" style={{ display: "block" }}>{last.action.replace(/\./g, " ")} · {last.object_id}</span></p> : <p className="small muted">No configuration changes recorded yet.</p>}
        {can(staff, "audit.view") && <a className="set-more" href={link(R, {}, { tab: "audit", section: "settings" })}>View activity <Icon name="arrow" size={14} /></a>}
      </section>
    </>
  );
}
