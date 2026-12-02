import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can, staffUsers, PRESETS, PRESET_KEYS, type Preset } from "@/lib/admin/permissions";
import { when, day } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { NAV } from "@/lib/admin/nav";
import { grantPreset, revokePreset, saveCommitment } from "./actions";

export const metadata: Metadata = { title: "Settings, Access & Health" };
type SP = { tab?: string; page?: string; actor?: string; type?: string; ok?: string; err?: string };

export default async function Settings({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("portal.view", "/manage/settings/");
  const sp = await searchParams;
  const tabs = [["access", "My access", true], ["team", "Team & roles", can(staff, "settings.staff")], ["commitments", "Service commitments", can(staff, "settings.staff")],
    ["audit", "Audit log", can(staff, "audit.view")], ["integrations", "Integrations", can(staff, "settings.system")], ["health", "Backups & health", can(staff, "settings.system")], ["status", "Workspace status", true]] as const;
  const allowed = tabs.filter((t) => t[2]).map((t) => t[0]) as string[];
  const tab = allowed.includes(sp.tab ?? "") ? sp.tab! : allowed.includes("team") ? "team" : "access";
  return (
    <>
      <div className="adm-head"><div><h1>Settings, Access &amp; Health</h1><p>Staff roles, service commitments, the audit trail and integration status.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="panel">
        <nav className="tabs">{tabs.filter((t) => t[2]).map(([k, l]) => <a key={k} href={link("/manage/settings/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>)}</nav>
        {tab === "access" && (
          <>
            <p>You&apos;re signed in as <b>{staff.name}</b> (WordPress role: {staff.wpRole || "none"}).</p>
            <p>Roles: {staff.presets.map((p) => PRESETS[p].label).join(", ") || "none"}</p>
            <p className="small">Permissions: {[...staff.caps].sort().join(", ")}</p>
          </>
        )}
        {tab === "team" && <Team staffId={staff.id} />}
        {tab === "commitments" && <Commitments />}
        {tab === "audit" && <Audit sp={sp} />}
        {tab === "integrations" && <Integrations />}
        {tab === "health" && <Health />}
        {tab === "status" && (
          <table className="tbl"><thead><tr><th>Workspace</th><th>Status</th></tr></thead>
            <tbody>{NAV.flatMap((g) => g.items).map((i) => <tr key={i.key}><td><a href={i.href}>{i.label}</a></td><td><span className={`pill ${i.status === "live" ? "ok" : i.status === "partial" ? "warn" : "muted"}`}>{i.status === "live" ? "Working on real data" : i.status === "partial" ? "Partly working" : "Waiting on data or a provider"}</span></td></tr>)}</tbody></table>
        )}
      </section>
    </>
  );
}

async function Team({ staffId }: { staffId: string }) {
  const people = await staffUsers();
  const grants = (await sql`select r.user_id, r.preset, r.expires_at, r.granted_at, g.name granted_by from admin_staff_roles r left join "user" g on g.id = r.granted_by`) as { user_id: string; preset: Preset; expires_at: string | null; granted_at: string; granted_by: string | null }[];
  return (
    <>
      <p className="muted small">WordPress administrators act as Owner and WordPress editors as Editor + Moderator automatically. Give anyone else the narrowest role that covers their work. Finance and iCount privacy are separate on purpose.</p>
      <table className="tbl"><thead><tr><th>Person</th><th>Roles</th><th></th></tr></thead>
        <tbody>{people.map((p) => (
          <tr key={p.id}><td><b>{p.name}</b><span className="sub">{p.email} · WordPress {p.role}</span></td>
            <td>{p.role === "administrator" && <span className="pill">Owner (WordPress admin)</span>} {p.role === "editor" && <span className="pill">Editor + Moderator (WordPress editor)</span>}
              {grants.filter((g) => g.user_id === p.id).map((g) => (
                <form key={g.preset} action={revokePreset} style={{ display: "inline-flex", gap: 4, margin: "2px 6px 2px 0", alignItems: "center" }}>
                  <input type="hidden" name="user" value={p.id} /><input type="hidden" name="preset" value={g.preset} /><input type="hidden" name="return" value="/manage/settings/?tab=team" />
                  <span className="pill muted">{PRESETS[g.preset]?.label}{g.expires_at ? ` · until ${day(g.expires_at)}` : ""}</span>
                  {p.id !== staffId && <button className="btn-a ghost sm" aria-label={`Remove ${PRESETS[g.preset]?.label} from ${p.name}`}>Remove</button>}
                </form>
              ))}</td><td></td></tr>
        ))}</tbody></table>
      <h3 style={{ marginTop: 18 }}>Give someone a role</h3>
      <form action={grantPreset} className="grid g4" style={{ gap: 12, alignItems: "end" }}>
        <input type="hidden" name="return" value="/manage/settings/?tab=team" />
        <div className="field"><label htmlFor="who">Member email or username</label><input id="who" name="who" required /></div>
        <div className="field"><label htmlFor="preset">Role</label><select id="preset" name="preset">{PRESET_KEYS.map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}</select></div>
        <div className="field"><label htmlFor="days">Access length</label><select id="days" name="days"><option value="0">Until removed</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></div>
        <div className="field"><label htmlFor="greason">Reason</label><input id="greason" name="reason" /></div>
        <button className="btn-a">Grant role</button>
      </form>
      <h3 style={{ marginTop: 18 }}>What each role can do</h3>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Role</th><th>Permissions</th></tr></thead>
        <tbody>{PRESET_KEYS.map((k) => <tr key={k}><td>{PRESETS[k].label}</td><td className="small">{PRESETS[k].caps.join(", ")}</td></tr>)}</tbody></table></div>
      <p className="muted small">Multi-factor sign-in isn&apos;t available yet: Better Auth&apos;s two-factor plugin needs adding to the sign-in flow. Until then, keep owner and finance roles to as few people as possible.</p>
    </>
  );
}

async function Commitments() {
  const rows = (await sql`select * from admin_sla order by label`) as { type: string; label: string; hours: number; active: boolean; note: string }[];
  return (
    <>
      <p className="muted small">Switch a commitment on to give that queue a due time (received time plus the hours below). They&apos;re off until you confirm them, because the public promises (shown in notes) count business days.</p>
      <table className="tbl"><thead><tr><th>Queue</th><th>Target</th><th>On</th><th></th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.type}><td><b>{r.label}</b>{r.note && <span className="sub">{r.note}</span>}</td>
            <td colSpan={3}>
              <form action={saveCommitment} className="filters" style={{ margin: 0, alignItems: "center" }}>
                <input type="hidden" name="type" value={r.type} /><input type="hidden" name="return" value="/manage/settings/?tab=commitments" />
                <input name="hours" type="number" min={1} max={720} defaultValue={r.hours} aria-label={`${r.label} hours`} style={{ width: 90 }} /> hours
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="active" defaultChecked={r.active} /> On</label>
                <button className="btn-a ghost sm">Save</button>
              </form>
            </td></tr>
        ))}</tbody></table>
    </>
  );
}

async function Audit({ sp }: { sp: SP }) {
  const page = pageNum(sp.page);
  const type = (sp.type ?? "").slice(0, 40);
  const rows = (await sql`select id, at, actor_label, action, object_type, object_id, reason, before, after from admin_audit
    where (${type} = '' or object_type = ${type}) order by at desc limit 51 offset ${(page - 1) * 50}`) as { id: number; at: string; actor_label: string; action: string; object_type: string; object_id: string; reason: string; before: unknown; after: unknown }[];
  const types = (await sql`select distinct object_type from admin_audit order by 1`) as { object_type: string }[];
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="audit" /><select name="type" defaultValue={type} aria-label="Record type"><option value="">All records</option>{types.map((t) => <option key={t.object_type}>{t.object_type}</option>)}</select><button className="btn-a ghost">Filter</button></form>
      {rows.length === 0 ? <div className="empty"><b>No events yet.</b>The log is append-only: nobody, including owners, can edit or delete entries from the app.</div> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Reason / change</th></tr></thead>
          <tbody>{rows.slice(0, 50).map((r) => <tr key={r.id}><td className="small">{when(r.at)}</td><td>{r.actor_label}</td><td>{r.action}</td><td>{r.object_type} {r.object_id}</td>
            <td className="small">{r.reason}{r.after ? <span className="sub">{JSON.stringify(r.before ?? {})} → {JSON.stringify(r.after)}</span> : null}</td></tr>)}</tbody></table></div>
      )}
      <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/settings/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > 50 && <a className="btn-a wine sm" href={link("/manage/settings/", sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

function Integrations() {
  // Only whether a credential is configured is shown, never its value.
  const has = (k: string) => Boolean(process.env[k]);
  const rows: [string, boolean, string][] = [
    ["Database (Neon)", has("DATABASE_URL"), "Connected"],
    ["Member sign-in (Better Auth)", has("BETTER_AUTH_SECRET"), "Sign-in works with WordPress passwords"],
    ["WordPress fallback", has("WP_ORIGIN"), "Unported pages are served by WordPress"],
    ["Stripe payments", has("STRIPE_SECRET_KEY"), "Checkout and webhooks still run on WordPress"],
    ["Paystack payouts", has("PAYSTACK_SECRET_KEY"), "Gig payouts in Nigeria run on WordPress"],
    ["Email sending", has("RESEND_API_KEY") || has("POSTMARK_TOKEN") || has("SMTP_URL"), "Needed for replies, notices and the newsletter"],
    ["Google Analytics 4 reporting", has("GA4_PROPERTY_ID"), "Needed for Analytics & Reports"],
  ];
  return (
    <table className="tbl"><thead><tr><th>Integration</th><th>On the new app</th><th>Notes</th></tr></thead>
      <tbody>{rows.map(([n, ok, note]) => <tr key={n}><td>{n}</td><td><span className={`pill ${ok ? "ok" : "muted"}`}>{ok ? "Configured" : "Not configured"}</span></td><td className="small">{note}</td></tr>)}</tbody></table>
  );
}

async function Health() {
  const [c] = (await sql`select (select count(*)::int from "user") users, (select count(*)::int from listings) listings, (select count(*)::int from forum_posts) posts,
    (select count(*)::int from admin_audit) audit, (select max(at) from admin_audit) last_audit, (select count(*)::int from session where "expiresAt" > now()) sessions, now() db_time`) as Record<string, number | string>[];
  const feeds = (await sql`select key, updated_at from feed_cache order by key`) as { key: string; updated_at: string }[];
  return (
    <>
      <dl className="kv">
        <dt>Deployment</dt><dd>{process.env.VERCEL_ENV ?? "local"} · {process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.VERCEL_DEPLOYMENT_ID ?? "no build id"}</dd>
        <dt>Database time</dt><dd>{when(String(c!.db_time))}</dd>
        <dt>Records</dt><dd>{c!.users} members · {c!.listings} listings · {c!.posts} forum posts · {c!.sessions} open sessions</dd>
        <dt>Audit log</dt><dd>{c!.audit} events · last {when(c!.last_audit ? String(c!.last_audit) : null)}</dd>
        <dt>Feeds</dt><dd>{feeds.length ? feeds.map((f) => `${f.key} ${when(f.updated_at)}`).join(" · ") : "None built on this database yet"}</dd>
        <dt>Backups</dt><dd>Neon keeps point-in-time history for this project (currently 1 day). Restore tests aren&apos;t recorded yet; run one on a branch before the domain moves.</dd>
      </dl>
    </>
  );
}
