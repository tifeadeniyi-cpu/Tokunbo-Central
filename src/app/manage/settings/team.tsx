import { sql } from "@/lib/db";
import { can, PRESETS, PRESET_KEYS, type Staff, type Preset, type Cap } from "@/lib/admin/permissions";
import { when, day } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { team, type Member } from "@/lib/admin/grants";
import { grantPreset, revokePreset } from "./actions";
import { inviteStaff, resendInvite, revokeInvite, setStaffState } from "./config-actions";

type SP = Record<string, string | undefined>;
const R = "/manage/settings/";

/** Module × action matrix over the existing permission keys. Create and edit share one permission in this app. */
const MATRIX: [string, Partial<Record<"view" | "edit" | "review" | "publish" | "export" | "settings", Cap>>][] = [
  ["Approval Inbox", { view: "queue.review", edit: "queue.assign", review: "queue.review" }],
  ["Members", { view: "members.view", edit: "members.suspend", export: "members.pii" }],
  ["Community", { view: "community.moderate", review: "community.moderate" }],
  ["Support", { view: "support.handle", edit: "support.handle" }],
  ["Content & Media", { view: "content.edit", edit: "content.edit", publish: "content.publish" }],
  ["Directory", { view: "directory.manage", edit: "directory.manage", review: "directory.claims", publish: "directory.publish", export: "directory.export", settings: "directory.entitlements" }],
  ["Jobs & Careers", { view: "jobs.view", edit: "jobs.edit", review: "jobs.safety", publish: "jobs.publish", export: "jobs.export", settings: "plans.manage" }],
  ["Events & Tickets", { view: "events.view", edit: "events.edit", review: "organizers.manage", publish: "events.publish", export: "events.export", settings: "tickets.manage" }],
  ["Gigs & Bookings", { view: "gigs.view", edit: "gigs.edit", review: "providers.review", publish: "gigs.publish", export: "gigs.export", settings: "plans.manage" }],
  ["Artists", { view: "artists.view", edit: "artists.edit", review: "artists.claims", publish: "artists.publish", export: "artists.export" }],
  ["Finance", { view: "finance.view", review: "finance.refund" }],
  ["Recognition & Tokens", { view: "tokens.view", edit: "tokens.adjust" }],
  ["iCount (restricted)", { view: "icount.view" as Cap, review: "icount.quality" as Cap, publish: "icount.publish" as Cap, export: "icount.export" as Cap, settings: "icount.survey_edit" as Cap }],
  ["Settings", { view: "portal.view", edit: "settings.system", settings: "settings.staff" }],
  ["Audit log", { view: "audit.view" }],
];
const ACTIONS = [["view", "View"], ["edit", "Create & edit"], ["review", "Review"], ["publish", "Publish"], ["export", "Export"], ["settings", "Manage settings"]] as const;

const scopeOf = (m: { caps: Set<Cap>; presets: Preset[] }) => m.presets.includes("owner") ? "All modules (no iCount data)" : MATRIX.filter(([, a]) => a.view && m.caps.has(a.view) && a.view !== "portal.view").map(([n]) => n).join(", ") || "Portal only";

export async function Team({ staff, sp, here }: { staff: Staff; sp: SP; here: string }) {
  const view = ["active", "invites", "deactivated", "roles"].includes(sp.view ?? "") ? sp.view! : "active";
  const people = await team();
  const [n] = (await sql`select count(*) filter (where status = 'pending' and expires_at > now())::int pending from admin_invites`) as { pending: number }[];
  const manage = can(staff, "settings.staff");
  const counts = { active: people.filter((p) => p.state === "active").length, deactivated: people.filter((p) => p.state === "deactivated").length };
  const open = sp.member ? people.find((p) => p.id === sp.member) : undefined;
  return (
    <>
      <div className="set-subhead">
        <nav className="seg" aria-label="Team views">{[["active", `Active team (${counts.active})`], ["invites", `Pending invitations (${n!.pending})`], ["deactivated", `Deactivated (${counts.deactivated})`], ["roles", "Roles & permissions"]].map(([k, l]) =>
          <a key={k} href={link(R, { tab: "team" }, { view: k })} aria-current={view === k ? "page" : undefined}>{l}</a>)}</nav>
        {manage && <a className="btn-a" href={link(R, { tab: "team", view }, { invite: "1" })}><Icon name="plus" size={16} /> Invite administrator</a>}
      </div>
      <p className="small muted">Administrators are member accounts with portal roles; public members never appear here. WordPress administrators and editors get their roles from WordPress.</p>
      <div className={open || sp.invite ? "split" : ""}>
        <div>
          {(view === "active" || view === "deactivated") && <People people={people.filter((p) => p.state === (view === "active" ? "active" : "deactivated"))} sp={sp} />}
          {view === "invites" && <Invites manage={manage} here={here} />}
          {view === "roles" && <Roles sp={sp} />}
        </div>
        {sp.invite && manage && <InviteDrawer here={here} />}
        {open && !sp.invite && <MemberDrawer m={open} staff={staff} sp={sp} here={here} />}
      </div>
    </>
  );
}

function People({ people, sp }: { people: Member[]; sp: SP }) {
  const q = (sp.q ?? "").toLowerCase().trim();
  const role = sp.role && sp.role in PRESETS ? (sp.role as Preset) : "";
  const scope = sp.scope ?? "";
  const list = people.filter((p) => (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) && (!role || p.presets.includes(role))
    && (!scope || (scope === "all" ? p.presets.includes("owner") : !p.presets.includes("owner"))));
  return (
    <section className="panel">
      <form method="get" className="filters" data-auto>
        <input type="hidden" name="tab" value="team" /><input type="hidden" name="view" value={sp.view ?? "active"} />
        <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Search name or email" aria-label="Search team" />
        <select name="role" defaultValue={role} aria-label="Role"><option value="">All roles</option>{PRESET_KEYS.map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}</select>
        <select name="scope" defaultValue={scope} aria-label="Access scope"><option value="">Any scope</option><option value="all">All modules</option><option value="limited">Limited to some modules</option></select>
        <select name="mfa" defaultValue="" aria-label="MFA" disabled title="Multi-factor sign-in isn't available yet"><option value="">MFA: not available</option></select>
        <button className="btn-a ghost">Apply</button>
      </form>
      {list.length === 0 ? <div className="empty"><b>No team members match these filters.</b>Clear the search or choose another role.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Name</th><th>Role</th><th className="wide-only">Access scope</th><th>Status</th><th>MFA</th><th className="wide-only">Last sign-in</th><th /></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id} className={sp.member === p.id ? "sel" : undefined}>
              <td><b>{p.name}</b><span className="sub">{p.email}</span></td>
              <td>{p.presets.map((k) => PRESETS[k].label).join(", ") || <span className="muted">No roles</span>}</td>
              <td className="wide-only small">{scopeOf(p)}</td>
              <td><span className={`pill ${p.state === "active" ? "ok" : "muted"}`}>{p.state === "active" ? "Active" : "Deactivated"}</span></td>
              <td><span className="pill muted" title="Multi-factor sign-in isn't available yet">Not available</span></td>
              <td className="wide-only small">{p.last_sign_in ? when(p.last_sign_in) : "—"}</td>
              <td><a className="btn-a ghost sm" href={link(R, sp, { member: p.id, invite: undefined })} data-open>View</a></td>
            </tr>))}</tbody></table></div>
      )}
      <p className="small muted">Last sign-in is when the person&apos;s most recent current session started. Failed sign-ins aren&apos;t recorded by the sign-in service.</p>
    </section>
  );
}

function MemberDrawer({ m, staff, sp, here }: { m: Member; staff: Staff; sp: SP; here: string }) {
  const close = link(R, sp, { member: undefined });
  const manage = can(staff, "settings.staff") && m.id !== staff.id;
  const extra = PRESET_KEYS.filter((k) => !m.presets.includes(k));
  return (
    <aside className={`panel drawer${sp.wide ? " wide" : ""}`} aria-label={`${m.name} access`}>
      <div className="drawer-h"><div><div className="muted small">Administrator</div><h2>{m.name}</h2></div>
        <div className="x"><a href={link(R, sp, { wide: sp.wide ? undefined : "1" })} aria-label={sp.wide ? "Collapse panel" : "Expand panel"}><Icon name="layout" size={18} /></a><a href={close} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <dl className="kv">
        <dt>Email</dt><dd>{m.email}</dd>
        <dt>Status</dt><dd>{m.state === "active" ? "Active" : `Deactivated ${m.changed_at ? day(m.changed_at) : ""}`}{m.status_reason ? <span className="sub">{m.status_reason}</span> : null}</dd>
        <dt>Access scope</dt><dd>{scopeOf(m)}</dd>
        <dt>Open assignments</dt><dd>{m.open_work}</dd>
        <dt>MFA</dt><dd>Not available yet</dd>
        <dt>Last sign-in</dt><dd>{m.last_sign_in ? when(m.last_sign_in) : "—"}</dd>
      </dl>
      <h3>Roles</h3>
      <ul className="list">{m.presets.map((k) => (
        <li key={k}><span className="grow"><b>{PRESETS[k].label}</b><span>{m.wpPresets.includes(k) ? "From their WordPress role (change it in WordPress)" : m.expires[k] ? `Until ${day(m.expires[k])}` : "Until removed"}</span></span>
          {manage && !m.wpPresets.includes(k) && <form action={revokePreset}><input type="hidden" name="user" value={m.id} /><input type="hidden" name="preset" value={k} /><input type="hidden" name="return" value={here} /><button className="btn-a ghost sm" data-confirm={`Remove ${PRESETS[k].label} from ${m.name}?`}>Remove</button></form>}</li>))}</ul>
      {manage && m.state === "active" && extra.length > 0 && (
        <form action={grantPreset} className="set-fields" style={{ marginTop: 10 }}>
          <input type="hidden" name="who" value={m.id} /><input type="hidden" name="return" value={here} />
          <div className="fld"><label htmlFor="gp">Add a role</label><select id="gp" name="preset">{extra.map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}</select><span className="help">You can only grant permissions you hold yourself. iCount roles need iCount permission management.</span></div>
          <div className="fld"><label htmlFor="gd">Access length</label><select id="gd" name="days"><option value="0">Until removed</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></div>
          <div className="fld"><label htmlFor="gr">Reason</label><input id="gr" name="reason" /></div>
          <button className="btn-a ghost sm">Grant role</button>
        </form>
      )}
      {manage && (
        <form action={setStaffState} className="set-fields set-danger">
          <input type="hidden" name="user" value={m.id} /><input type="hidden" name="version" value={m.status_version ?? 0} /><input type="hidden" name="return" value={here} />
          {m.state === "active" ? <>
            <b>Deactivate access</b>
            <span className="small">Removes portal access on their next page load. Their member account, posts, authorship and audit history stay. {m.open_work} open assignment{m.open_work === 1 ? "" : "s"} will return to the unassigned queue.</span>
            <div className="fld"><label htmlFor="dr">Reason (recorded)</label><input id="dr" name="reason" required minLength={5} /></div>
            <button className="btn-a wine sm" name="to" value="deactivated" data-confirm={`Deactivate ${m.name}'s portal access?`}>Deactivate access</button>
          </> : <>
            <b>Reactivate access</b><span className="small">Restores the roles they still hold.</span>
            <div className="fld"><label htmlFor="rr">Reason</label><input id="rr" name="reason" /></div>
            <button className="btn-a sm" name="to" value="active">Reactivate access</button>
          </>}
        </form>
      )}
      {m.id === staff.id && <p className="small muted">You can&apos;t change your own access. Ask another administrator.</p>}
    </aside>
  );
}

function InviteDrawer({ here }: { here: string }) {
  void here;
  return (
    <aside className="panel drawer" aria-label="Invite administrator">
      <div className="drawer-h"><div><div className="muted small">Team &amp; access</div><h2>Invite administrator</h2></div><div className="x"><a href={link(R, { tab: "team" }, {})} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <SettingsForm action={inviteStaff} sticky={false} saveLabel="Create invitation" pendingLabel="Creating…">
        <div className="set-fields">
          <div className="fld"><label htmlFor="iname">Name (optional)</label><input id="iname" name="name" maxLength={120} /></div>
          <div className="fld"><label htmlFor="iemail">Email</label><input id="iemail" name="email" type="email" required aria-describedby="iemail-h" /><span id="iemail-h" className="help">They accept by signing in with the account for this email. If they don&apos;t have one, they sign up first; no duplicate account is created.</span></div>
          <div className="fld"><label htmlFor="ipreset">Role</label><select id="ipreset" name="preset" aria-describedby="ipreset-h">{PRESET_KEYS.map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}</select>
            <span id="ipreset-h" className="help">Grants exactly this role&apos;s permissions (see Roles &amp; permissions). Roles are the access scope; there are no per-person custom scopes.</span></div>
        </div>
        <p className="small muted">The link expires after the period set in Security, works once, and is shown only now. Email isn&apos;t connected, so you send it yourself.</p>
      </SettingsForm>
    </aside>
  );
}

async function Invites({ manage, here }: { manage: boolean; here: string }) {
  const rows = (await sql`select i.id, i.email, i.name, i.preset, case when i.status = 'pending' and i.expires_at <= now() then 'expired' else i.status end status, i.delivery, i.expires_at, i.created_at, i.resent_at, i.accepted_at, i.version, u.name inviter
    from admin_invites i left join "user" u on u.id = i.created_by order by i.created_at desc limit 100`) as { id: number; email: string; name: string; preset: Preset; status: string; delivery: string; expires_at: string; created_at: string; resent_at: string | null; accepted_at: string | null; version: number; inviter: string | null }[];
  const ST: Record<string, [string, string]> = { pending: ["Pending", "warn"], accepted: ["Accepted", "ok"], revoked: ["Revoked", "muted"], expired: ["Expired", "bad"] };
  return (
    <section className="panel">
      {rows.length === 0 ? <div className="empty"><b>No invitations yet.</b>Invite an administrator to give a member account portal access.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Invitee</th><th>Role</th><th>Delivery</th><th>Acceptance</th><th>Expires</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><b>{r.name || r.email}</b><span className="sub">{r.email} · by {r.inviter ?? "—"} {day(r.created_at)}</span></td><td>{PRESETS[r.preset]?.label ?? r.preset}</td>
              <td><span className="pill muted">{r.delivery === "emailed" ? "Emailed" : "Link shown to inviter"}</span>{r.resent_at && <span className="sub">New link {day(r.resent_at)}</span>}</td>
              <td><span className={`pill ${ST[r.status]?.[1]}`}>{ST[r.status]?.[0]}</span>{r.accepted_at && <span className="sub">{when(r.accepted_at)}</span>}</td>
              <td className="small">{r.status === "pending" || r.status === "expired" ? when(r.expires_at) : "—"}</td>
              <td>{manage && (r.status === "pending" || r.status === "expired") && <div className="row-actions">
                <SettingsForm action={resendInvite} sticky={false} saveLabel="New link" pendingLabel="…"><input type="hidden" name="invite" value={r.id} /><input type="hidden" name="version" value={r.version} /></SettingsForm>
                {r.status === "pending" && <form action={revokeInvite}><input type="hidden" name="invite" value={r.id} /><input type="hidden" name="return" value={here} /><button className="btn-a ghost sm" data-confirm={`Revoke the invitation for ${r.email}?`}>Revoke</button></form>}</div>}</td>
            </tr>))}</tbody></table></div>
      )}
      <p className="small muted">Delivery and acceptance are tracked separately. Only a hash of each link is stored.</p>
    </section>
  );
}

function Roles({ sp }: { sp: SP }) {
  const role = sp.preset && sp.preset in PRESETS ? (sp.preset as Preset) : "owner";
  const caps = new Set<string>(PRESETS[role].caps);
  return (
    <section className="panel">
      <form method="get" className="filters" data-auto><input type="hidden" name="tab" value="team" /><input type="hidden" name="view" value="roles" />
        <label className="small">Role <select name="preset" defaultValue={role}>{PRESET_KEYS.map((k) => <option key={k} value={k}>{PRESETS[k].label}</option>)}</select></label><button className="btn-a ghost">Show</button></form>
      <div className="tbl-wrap"><table className="tbl set-matrix"><caption className="sr-only">Permissions for {PRESETS[role].label}</caption>
        <thead><tr><th>Module</th>{ACTIONS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody>{MATRIX.map(([mod, a]) => <tr key={mod}><td><b>{mod}</b></td>{ACTIONS.map(([k]) => { const c = a[k]; return <td key={k}>{!c ? <span className="muted" aria-label="Not applicable">·</span> : caps.has(c) ? <span className="pill ok" title={c}><Icon name="check" size={12} /> Yes</span> : <span className="pill muted" title={c}>No</span>}</td>; })}</tr>)}</tbody></table></div>
      <p className="small muted">Every action is checked on the server against these permissions, not just hidden in the interface. The Owner role doesn&apos;t include iCount privacy permissions; those come only from the iCount roles. Hover a cell to see the permission key.</p>
    </section>
  );
}
