import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSettings, NOTICE_EVENTS, ZONES } from "@/lib/admin/config";
import { saveSection, savePrefs } from "./config-actions";
import { saveCommitment } from "./actions";
import { Effect } from "./ui";

type SP = Record<string, string | undefined>;
const R = "/manage/settings/";

const TEMPLATES: [string, string, string][] = [
  ["Staff invitation", "Admin portal", "The link is shown once to the person who invites; nothing is emailed"],
  ["Support replies", "Support Inbox", "Replies are recorded here; delivery to the member still goes through WordPress"],
  ["Submission decisions", "Approval Inbox", "Approve and reject notices are sent by WordPress"],
  ["Ticket and booking emails", "Events, Gigs", "Sent by WordPress with Stripe receipts"],
  ["Newsletter and campaigns", "Campaigns & Media", "No sending is connected to this app"],
];

export async function Notifications({ staff, sp }: { staff: Staff; sp: SP }) {
  const sec = ["rules", "mine", "commitments", "templates"].includes(sp.sec ?? "") ? sp.sec! : can(staff, "settings.staff") ? "rules" : "mine";
  const subs: [string, string, boolean][] = [["rules", "Platform rules", can(staff, "settings.staff")], ["mine", "My preferences", true], ["commitments", "Service commitments", can(staff, "settings.staff")], ["templates", "Templates & delivery", true]];
  return (
    <div className="ic-set">
      <nav className="panel ic-setnav" aria-label="Notification settings">
        {subs.filter((s) => s[2]).map(([k, l]) => <a key={k} href={link(R, { tab: "notifications" }, { sec: k })} aria-current={sec === k ? "page" : undefined}>{l}</a>)}
      </nav>
      <div>
        {sec === "rules" && <Rules staff={staff} />}
        {sec === "mine" && <Mine staff={staff} />}
        {sec === "commitments" && <Commitments />}
        {sec === "templates" && <Templates />}
      </div>
    </div>
  );
}

async function Rules({ staff }: { staff: Staff }) {
  const s = await getSettings(["notification_rules"]);
  const rules = (s.notification_rules?.value as Record<string, { inapp?: boolean }>) ?? {};
  const v = JSON.stringify({ notification_rules: s.notification_rules?.version ?? 0 });
  return (
    <SettingsForm action={saveSection} disabled={!can(staff, "settings.staff")}>
      <input type="hidden" name="_section" value="notifications" /><input type="hidden" name="_v" value={v} />
      <section className="panel set-panel">
        <div className="set-h"><div><h2>Platform notification rules</h2><p>Which in-app notices staff see in the header bell. Each person can mute more for themselves.</p></div><span className="pill muted">Platform-wide</span></div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Event</th><th>Who sees it</th><th>In-app</th><th className="wide-only">Email</th><th className="wide-only">SMS</th></tr></thead>
          <tbody>{NOTICE_EVENTS.map(([k, label, who]) => (
            <tr key={k}><td><b>{label}</b></td><td className="small">{who}</td>
              <td><label className="switch"><input type="checkbox" name={`n_${k}`} defaultChecked={rules[k]?.inapp !== false} aria-label={`${label}: in-app`} /><i /></label></td>
              <td className="wide-only"><span className="pill muted">Not connected</span></td><td className="wide-only"><span className="pill muted">Not connected</span></td></tr>
          ))}</tbody></table></div>
        <p className="small muted set-note"><Icon name="info" size={14} /> Notices only go to people whose role covers the item; turning an event on never widens who can see it. Email and SMS need a delivery provider connected to this app first (see Integrations).</p>
        <Effect k="notification_rules" />
      </section>
    </SettingsForm>
  );
}

async function Mine({ staff }: { staff: Staff }) {
  const rows = (await sql`select key, value from admin_preferences where user_id = ${staff.id} and key in ('timezone', 'muted_notices')`) as { key: string; value: unknown }[];
  const tz = (rows.find((r) => r.key === "timezone")?.value as string) ?? "";
  const muted = new Set((rows.find((r) => r.key === "muted_notices")?.value as string[]) ?? []);
  return (
    <SettingsForm action={savePrefs} saveLabel="Save my preferences">
      <section className="panel set-panel">
        <div className="set-h"><div><h2>My preferences</h2><p>Only affect you. Nobody else can see or change them.</p></div><span className="pill muted">Personal</span></div>
        <div className="set-fields g2">
          <div className="fld"><label htmlFor="my_tz">My timezone</label><select id="my_tz" name="my_tz" defaultValue={tz}><option value="">Use the platform default</option>{ZONES.map((z) => <option key={z}>{z}</option>)}</select><span className="help">Saved for your displays; most admin times are still labelled UTC</span></div>
        </div>
        <h3 style={{ marginTop: 16 }}>Notices I see</h3>
        <ul className="set-switches">{NOTICE_EVENTS.map(([k, label, who]) => (
          <li key={k}><span><b>{label}</b><span>{who}</span></span><label className="switch"><input type="checkbox" name={`m_${k}`} defaultChecked={!muted.has(k)} aria-label={label} /><i /></label></li>
        ))}</ul>
        <p className="small muted">A notice the platform rules turn off stays off even if it&apos;s on here.</p>
      </section>
    </SettingsForm>
  );
}

async function Commitments() {
  const rows = (await sql`select * from admin_sla order by label`) as { type: string; label: string; hours: number; active: boolean; note: string }[];
  return (
    <section className="panel set-panel">
      <div className="set-h"><div><h2>Service commitments</h2><p>Give a queue a due time (received time plus these hours). Overdue items raise the Overdue reviews notice.</p></div><span className="pill muted">Platform-wide</span></div>
      <p className="muted small">Off until you confirm them, because the public promises (shown in notes) count business days.</p>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Queue</th><th>Target</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.type}><td><b>{r.label}</b>{r.note && <span className="sub">{r.note}</span>}</td>
            <td>
              <form action={saveCommitment} className="filters" style={{ margin: 0, alignItems: "center" }}>
                <input type="hidden" name="type" value={r.type} /><input type="hidden" name="return" value={`${R}?tab=notifications&sec=commitments`} />
                <input name="hours" type="number" min={1} max={720} defaultValue={r.hours} aria-label={`${r.label} hours`} style={{ width: 90 }} /> hours
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="active" defaultChecked={r.active} /> On</label>
                <button className="btn-a ghost sm">Save</button>
              </form>
            </td></tr>
        ))}</tbody></table></div>
    </section>
  );
}

function Templates() {
  return (
    <section className="panel set-panel">
      <div className="set-h"><div><h2>Templates &amp; delivery history</h2><p>Where each kind of message is sent from today.</p></div><span className="pill warn">Needs email integration</span></div>
      <div className="banner small"><Icon name="alert" size={16} /><span><b>No email provider is connected to this app.</b> Template editing and delivery history need one (for example Resend or Postmark). Until then nothing here sends email, and no delivery results are shown rather than invented ones.</span></div>
      <div className="tbl-wrap" style={{ marginTop: 12 }}><table className="tbl small"><thead><tr><th>Message</th><th>Module</th><th>Sent by today</th></tr></thead>
        <tbody>{TEMPLATES.map(([n, m, w]) => <tr key={n}><td><b>{n}</b></td><td>{m}</td><td>{w}</td></tr>)}</tbody></table></div>
    </section>
  );
}
