import { headers } from "next/headers";
import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { can, PRESETS, type Staff } from "@/lib/admin/permissions";
import { when } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { getSettings } from "@/lib/admin/config";
import { team } from "@/lib/admin/grants";
import { saveSection, revokeSession, signOutOthers } from "./config-actions";
import { Effect } from "./ui";

type SP = Record<string, string | undefined>;
const R = "/manage/settings/";

/** Turns a user agent into "Chrome on macOS" so the raw string (and any IP) never has to be shown. */
function device(ua: string | null) {
  if (!ua) return "Unknown device";
  const b = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /HeadlessChrome|node|curl/i.test(ua) ? "Script" : "Browser";
  const o = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return o ? `${b} on ${o}` : b;
}

export async function Security({ staff, sp }: { staff: Staff; sp: SP }) {
  const sec = ["policy", "sessions", "review"].includes(sp.sec ?? "") ? sp.sec! : "policy";
  return (
    <div className="ic-set">
      <nav className="panel ic-setnav" aria-label="Security settings">
        {([["policy", "Sign-in policy", "Timeouts, invitations, MFA"], ["sessions", "Sessions", "Signed-in devices"], ["review", "Access review", "Who holds sensitive roles"]] as const).map(([k, l, d]) =>
          <a key={k} href={link(R, { tab: "security" }, { sec: k })} aria-current={sec === k ? "page" : undefined}>{l}<span>{d}</span></a>)}
      </nav>
      <div>
        {sec === "policy" && <Policy staff={staff} />}
        {sec === "sessions" && <Sessions staff={staff} />}
        {sec === "review" && <Review />}
      </div>
    </div>
  );
}

async function Policy({ staff }: { staff: Staff }) {
  const s = await getSettings(["admin_idle_minutes", "invite_expiry_days"]);
  const idle = (s.admin_idle_minutes?.value as number) ?? 0; const exp = (s.invite_expiry_days?.value as number) ?? 7;
  const v = JSON.stringify({ admin_idle_minutes: s.admin_idle_minutes?.version ?? 0, invite_expiry_days: s.invite_expiry_days?.version ?? 0 });
  const dis = !can(staff, "settings.system");
  return (
    <>
      <SettingsForm action={saveSection} disabled={dis}>
        <input type="hidden" name="_section" value="security" /><input type="hidden" name="_v" value={v} />
        <section className="panel set-panel">
          <div className="set-h"><div><h2>Admin sign-in policy</h2><p>Applies to everyone using this portal.</p></div><span className="pill muted">Platform-wide</span></div>
          <div className="set-fields g2">
            <div className="fld"><label htmlFor="idle">Inactivity timeout (minutes)</label><input id="idle" name="idle" type="number" min={0} max={1440} defaultValue={idle} disabled={dis} aria-describedby="idle-h" /><span id="idle-h" className="help">0 is off. Otherwise 15 to 1,440. Takes effect on each person&apos;s next page load, including yours.</span></div>
            <div className="fld"><label htmlFor="invite_days">Invitation link lifetime (days)</label><input id="invite_days" name="invite_days" type="number" min={1} max={30} defaultValue={exp} disabled={dis} /><span className="help">New invitations only; existing links keep their expiry</span></div>
          </div>
          <Effect k="admin_idle_minutes" /><Effect k="invite_expiry_days" />
        </section>
      </SettingsForm>
      <section className="panel set-panel" style={{ marginTop: 20 }}>
        <div className="set-h"><div><h2>Not configurable here yet</h2><p>Shown so nobody assumes these are on.</p></div><span className="pill warn">Needs work</span></div>
        <ul className="list small">
          <li><span className="grow"><b>Multi-factor sign-in</b><span>Not available. Better Auth&apos;s two-factor plugin has to be added to the sign-in flow first. Until then keep Owner, Finance and iCount roles to as few people as possible.</span></span><span className="pill warn">Off</span></li>
          <li><span className="grow"><b>Password rules</b><span>Passwords are the members&apos; WordPress passwords; length and reset rules are WordPress&apos;s. This app never shows or stores a readable password.</span></span><span className="pill muted">WordPress</span></li>
          <li><span className="grow"><b>IP allow-list for /manage</b><span>Not built. Would be set in Vercel&apos;s firewall rather than here.</span></span><span className="pill muted">Off</span></li>
          <li><span className="grow"><b>Session lifetime</b><span>Better Auth default (7 days, refreshed on use). Changing it is a code setting.</span></span><span className="pill muted">Fixed</span></li>
        </ul>
      </section>
    </>
  );
}

async function Sessions({ staff }: { staff: Staff }) {
  const cur = await auth.api.getSession({ headers: await headers() });
  const sid = cur ? (cur.session as { id: string }).id : "";
  const all = can(staff, "settings.system");
  const ids = all ? (await team()).map((m) => m.id) : [staff.id];
  const rows = (await sql`select s.id, s."userId" uid, u.name, s."createdAt" created, s."expiresAt" expires, s."userAgent" ua, a.last_seen
    from session s join "user" u on u.id = s."userId" left join admin_activity a on a.session_id = s.id
    where s."userId" = any(${ids}) and s."expiresAt" > now() order by (s."userId" = ${staff.id}) desc, coalesce(a.last_seen, s."createdAt") desc limit 100`) as { id: string; uid: string; name: string; created: string; expires: string; ua: string | null; last_seen: string | null }[];
  const others = rows.filter((r) => r.uid === staff.id && r.id !== sid).length;
  return (
    <section className="panel set-panel">
      <div className="set-h"><div><h2>Signed-in sessions</h2><p>{all ? "Your sessions and other administrators'. Member sessions are managed in Members." : "Your own sessions."}</p></div>
        {others > 0 && <form action={signOutOthers}><button className="btn-a ghost sm">Sign out my other {others} session{others === 1 ? "" : "s"}</button></form>}</div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Person</th><th>Device</th><th>Signed in</th><th>Last portal activity</th><th className="wide-only">Expires</th><th /></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td><b>{r.name}</b>{r.id === sid && <span className="pill ok" style={{ marginLeft: 6 }}>This session</span>}</td><td>{device(r.ua)}</td><td className="small">{when(r.created)}</td>
            <td className="small">{r.last_seen ? when(r.last_seen) : "No portal visits"}</td><td className="wide-only small">{when(r.expires)}</td>
            <td>{r.id !== sid && <form action={revokeSession}><input type="hidden" name="session" value={r.id} /><button className="btn-a ghost sm" aria-label={`End ${r.name}'s session on ${device(r.ua)}`}>End session</button></form>}</td></tr>
        ))}</tbody></table></div>
      <p className="small muted">IP addresses and session tokens aren&apos;t shown. Ending a session signs that device out at once and is recorded in the audit log.</p>
    </section>
  );
}

async function Review() {
  const people = (await team()).filter((m) => m.state === "active");
  const SENSITIVE: [string, (c: Set<string>) => boolean][] = [
    ["Owner / System settings", (c) => c.has("settings.system")],
    ["Can manage staff", (c) => c.has("settings.staff")],
    ["Finance and refunds", (c) => c.has("finance.refund") || c.has("finance.refund_execute")],
    ["iCount privacy", (c) => c.has("icount.permissions") || c.has("icount.evidence")],
    ["View as member", (c) => c.has("members.view_as")],
  ];
  const stale = people.filter((p) => !p.last_sign_in || Date.now() - new Date(p.last_sign_in).getTime() > 90 * 864e5);
  return (
    <section className="panel set-panel">
      <div className="set-h"><div><h2>Access review</h2><p>Who holds the most sensitive permissions. Change roles in Team &amp; Access.</p></div><a className="btn-a ghost sm" href={link(R, {}, { tab: "team" })}>Open Team &amp; Access</a></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Permission group</th><th className="num">People</th><th>Who</th></tr></thead>
        <tbody>{SENSITIVE.map(([n, f]) => { const w = people.filter((p) => f(p.caps as Set<string>)); return (
          <tr key={n}><td><b>{n}</b></td><td className="num">{w.length}</td><td className="small">{w.map((p) => `${p.name} (${p.presets.map((x) => PRESETS[x].label).join(", ")})`).join(" · ") || "Nobody"}</td></tr>); })}</tbody></table></div>
      {stale.length > 0 && <div className="banner small" style={{ marginTop: 12 }}><Icon name="alert" size={16} /><span><b>{stale.length} administrator{stale.length === 1 ? " hasn't" : "s haven't"} signed in to this app for 90 days or more:</b> {stale.map((p) => p.name).join(", ")}. Consider removing roles they no longer need.</span></div>}
    </section>
  );
}
