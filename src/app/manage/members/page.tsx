import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { day, ago, when, initials, maskEmail } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { restrict, lift, revealContact, memberNote, openAppeal, startViewAs, eraseMember } from "./actions";
import { sendingBlocker } from "@/lib/admin/outbox";
import { RecordMessages } from "@/components/admin/Messages";

export const metadata: Metadata = { title: "Members & Organizations" };
type SP = { tab?: string; q?: string; page?: string; open?: string; mtab?: string; status?: string; verified?: string; country?: string; joined?: string; seen?: string; sort?: string; ok?: string; err?: string };
const SORTS: Record<string, string> = { new: "Newest first", old: "Oldest first", name: "Name A–Z", seen: "Recently active" };
const PER = 25;

export default async function Members({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("members.view", "/manage/members/");
  const sp = await searchParams;
  const tab = ["all", "new", "restricted", "staff", "organizations", "requests"].includes(sp.tab ?? "") ? sp.tab! : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = pageNum(sp.page);
  const like = `%${q}%`;
  const verified = ["yes", "no"].includes(sp.verified ?? "") ? sp.verified! : "";
  const status = ["active", "restricted"].includes(sp.status ?? "") ? sp.status! : "";
  const country = (sp.country ?? "").slice(0, 60);
  const joined = [7, 30, 90, 365].includes(Number(sp.joined)) ? Number(sp.joined) : 0;
  const seen = ["7", "30", "90", "never"].includes(sp.seen ?? "") ? sp.seen! : "";
  const sort = SORTS[sp.sort ?? ""] ? sp.sort! : "new";
  const countries = (await sql`select country, count(*)::int n from member_admin_profile where country <> '' group by country order by n desc limit 60`) as { country: string; n: number }[];
  const [stats] = (await sql`select count(*)::int total, count(*) filter (where "emailVerified")::int verified,
      (select count(distinct "userId")::int from session where "updatedAt" > now() - interval '30 days') active,
      (select count(distinct user_id)::int from admin_member_restrictions where lifted_at is null and (ends_at is null or ends_at > now())) restricted
    from "user"`) as { total: number; verified: number; active: number; restricted: number }[];

  type Row = { id: string; name: string; username: string | null; email: string; role: string; verified: boolean; joined: string; last_seen: string | null; listings: number; posts: number; restricted: boolean };
  let rows: Row[] = [];
  let orgs: { wp_id: number; name: string; directory: string; city: string; country: string; owner: string | null; owner_id: string | null; verified_at: string; tier: string }[] = [];
  let requests: { id: number; subject: string; name: string; received_at: string; status: string }[] = [];
  if (tab === "organizations") {
    orgs = (await sql`select l.wp_id, l.name, l.directory::text directory, l.city, l.country, u.name owner, u.id owner_id, l.verified_at, l.tier
      from listings l left join "user" u on u."wpUserId" = l.owner_wp_user where l.owner_wp_user is not null and l.status = 'publish'
        and (${q} = '' or l.name ilike ${like}) order by l.name limit ${PER + 1} offset ${(page - 1) * PER}`) as typeof orgs;
  } else if (tab === "requests") {
    requests = (await sql`select id, subject, name, received_at, status from support_messages where topic ilike '%privacy%' or subject ilike '%privacy%' or subject ilike '%delete my%'
      order by received_at desc limit 50`) as typeof requests;
  } else {
    rows = (await sql`select u.id, u.name, u.username, u.email, coalesce(u.role, 'subscriber') role, u."emailVerified" verified, u."createdAt" joined,
        (select max(s."updatedAt") from session s where s."userId" = u.id) last_seen,
        (select count(*)::int from listings l where l.owner_wp_user = u."wpUserId") listings,
        (select count(*)::int from forum_posts p where p.user_id = u.id) posts,
        exists (select 1 from admin_member_restrictions r where r.user_id = u.id and r.lifted_at is null and (r.ends_at is null or r.ends_at > now())) restricted
      from "user" u
      left join member_admin_profile mp on mp.user_id = u.id
      where (${q} = '' or u.name ilike ${like} or u.username ilike ${like} or u.email ilike ${like})
        and (${verified} = '' or u."emailVerified" = (${verified} = 'yes'))
        and (${country} = '' or mp.country = ${country})
        and (${joined} = 0 or u."createdAt" > now() - make_interval(days => ${joined}))
        and (${seen} = '' or (${seen} = 'never' and not exists (select 1 from session s where s."userId" = u.id))
          or (${seen} <> 'never' and exists (select 1 from session s where s."userId" = u.id and s."updatedAt" > now() - make_interval(days => ${Number(seen) || 0}))))
        and (${status} = '' or (${status} = 'restricted') = exists (select 1 from admin_member_restrictions r where r.user_id = u.id and r.lifted_at is null and (r.ends_at is null or r.ends_at > now())))
        and (${tab} <> 'new' or u."createdAt" > now() - interval '30 days')
        and (${tab} <> 'staff' or u.role in ('administrator','editor') or exists (select 1 from admin_staff_roles r where r.user_id = u.id))
        and (${tab} <> 'restricted' or exists (select 1 from admin_member_restrictions r where r.user_id = u.id and r.lifted_at is null and (r.ends_at is null or r.ends_at > now())))
      order by case when ${sort} = 'name' then lower(u.name) end asc, case when ${sort} = 'old' then u."createdAt" end asc,
        case when ${sort} = 'seen' then (select max(s."updatedAt") from session s where s."userId" = u.id) end desc nulls last, u."createdAt" desc
      limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
  }
  const more = rows.length > PER || orgs.length > PER;
  rows = rows.slice(0, PER);
  orgs = orgs.slice(0, PER);
  const openId = sp.open && /^[0-9A-Za-z_-]{1,64}$/.test(sp.open) ? sp.open : null;
  const here = link("/manage/members/", sp);

  return (
    <>
      <div className="adm-head">
        <div><h1>Members &amp; Organizations</h1><p>Accounts, access and community participation.</p></div>
        <div className="actions">{can(staff, "settings.staff") && <a className="btn-a" href="/manage/settings/?tab=team">Staff access</a>}</div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="users" /></span><span><span className="lbl">Total members</span><span className="val">{stats!.total}</span><span className="sub">Accounts copied from WordPress</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="mail" /></span><span><span className="lbl">Email verified</span><span className="val">{stats!.verified}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="calendar" /></span><span><span className="lbl">Active in last 30 days</span><span className="val">{stats!.active}</span><span className="sub">Signed in on the new site</span></span></div>
        <a className="panel kpi" href={link("/manage/members/", {}, { tab: "restricted" })}><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Restricted accounts</span><span className="val">{stats!.restricted}</span></span></a>
      </section>
      <div className={openId ? "split" : ""}>
        <section className="panel" data-autoopen>
          <nav className="tabs">
            {[["all", "All members"], ["new", "New"], ["restricted", "Restricted"], ["staff", "Staff"], ["organizations", "Organizations"], ["requests", "Account requests"]].map(([k, l]) => (
              <a key={k} href={link("/manage/members/", {}, { tab: k === "all" ? undefined : k })} aria-current={tab === k ? "page" : undefined}>{l}</a>
            ))}
          </nav>
          {tab !== "requests" && (
            <form className="filters" method="get"><input type="hidden" name="tab" value={tab} />
              <input type="search" name="q" defaultValue={q} placeholder={tab === "organizations" ? "Search organization name" : "Search name, username or email"} aria-label="Search" />
              {tab !== "organizations" && <>
                <select name="status" defaultValue={status} aria-label="Account status"><option value="">Any status</option><option value="active">Active</option><option value="restricted">Restricted</option></select>
                <select name="verified" defaultValue={verified} aria-label="Email verification"><option value="">Any verification</option><option value="yes">Email verified</option><option value="no">Not verified</option></select>
                <select name="country" defaultValue={country} aria-label="Country"><option value="">Any country</option>{countries.map((c) => <option key={c.country} value={c.country}>{c.country} ({c.n})</option>)}</select>
                <select name="joined" defaultValue={joined || ""} aria-label="Joined"><option value="">Joined any time</option><option value="7">Joined last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></select>
                <select name="seen" defaultValue={seen} aria-label="Last active"><option value="">Last active: any</option><option value="7">Active last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="never">Never signed in on the new site</option></select>
                <select name="sort" defaultValue={sort} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </>}
              <button className="btn-a ghost">Apply</button>
              {(q || status || verified || country || joined || seen) && <a className="btn-a ghost" href={link("/manage/members/", { tab })}>Clear</a>}</form>
          )}
          {tab === "organizations" ? (
            orgs.length === 0 ? <div className="empty"><b>No claimed organizations{q ? " match" : " yet"}.</b>Listings appear here once an owner claim is approved.</div> : (
              <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Organization</th><th>Owner</th><th>Verification</th><th>Tier</th></tr></thead>
                <tbody>{orgs.map((o) => (
                  <tr key={o.wp_id}><td><span className="ttl" dangerouslySetInnerHTML={{ __html: o.name }} /><span className="sub">{o.directory} · {[o.city, o.country].filter(Boolean).join(", ")}</span></td>
                    <td>{o.owner_id ? <a href={link("/manage/members/", sp, { open: o.owner_id })}>{o.owner}</a> : <span className="muted">WordPress user not copied</span>}</td>
                    <td>{o.verified_at ? <span className="pill ok">Verified {o.verified_at}</span> : <span className="pill muted">Not verified</span>}</td>
                    <td>{o.tier || "free"}</td></tr>
                ))}</tbody></table></div>
            )
          ) : tab === "requests" ? (
            requests.length === 0 ? <div className="empty"><b>No privacy or account requests.</b>Requests sent through the contact form with the privacy topic show here.</div> : (
              <table className="tbl"><thead><tr><th>Request</th><th>Received</th><th>Status</th></tr></thead>
                <tbody>{requests.map((r) => <tr key={r.id}><td><a className="ttl" href={`/manage/support/?open=${r.id}`}>{r.subject}</a><span className="sub">{r.name}</span></td><td>{day(r.received_at)}</td><td><span className="pill warn">{r.status}</span></td></tr>)}</tbody></table>
            )
          ) : rows.length === 0 ? <div className="empty"><b>No members{q ? " match that search" : ""}.</b></div> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Member</th><th>Account</th><th>Activity</th><th>Joined</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} className={openId === r.id ? "sel" : undefined}>
                  <td><span style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="avatar">{initials(r.name)}</span>
                    <span><a className="ttl" href={link("/manage/members/", sp, { open: r.id })}>{r.name}</a><span className="sub">@{r.username ?? "—"} · {maskEmail(r.email)}</span></span></span></td>
                  <td>{r.restricted ? <span className="pill bad">Restricted</span> : r.verified ? <span className="pill ok">Active</span> : <span className="pill warn">Unverified</span>}{r.role !== "subscriber" && <span className="pill muted" style={{ marginLeft: 4 }}>{r.role}</span>}</td>
                  <td className="small">{[r.listings && `${r.listings} listing${r.listings === 1 ? "" : "s"}`, r.posts && `${r.posts} post${r.posts === 1 ? "" : "s"}`].filter(Boolean).join(" · ") || "Profile only"}<span className="sub">{r.last_seen ? `Seen ${ago(r.last_seen)}` : "Not signed in on the new site"}</span></td>
                  <td>{day(r.joined)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <p className="muted small"><Icon name="shield" size={14} /> Staff access is managed separately from member status, in Settings.</p>
          <div className="pager"><span>Showing {(rows.length || orgs.length) ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.max(rows.length, orgs.length)}</span>
            {page > 1 && <a className="btn-a ghost sm" href={link("/manage/members/", sp, { page: String(page - 1) })}>Previous</a>}
            {more && <a className="btn-a wine sm" href={link("/manage/members/", sp, { page: String(page + 1) })}>Next</a>}</div>
        </section>
        {openId && <MemberPanel id={openId} sp={sp} staffCan={{ suspend: can(staff, "members.suspend"), pii: can(staff, "members.pii"), tokens: can(staff, "tokens.view"), finance: can(staff, "finance.view"), viewAs: can(staff, "members.view_as"), erase: can(staff, "settings.staff") }} staffId={staff.id} close={link("/manage/members/", sp, { open: undefined, mtab: undefined })} here={here} />}
      </div>
    </>
  );
}

type Can = { suspend: boolean; pii: boolean; tokens: boolean; finance: boolean; viewAs: boolean; erase: boolean };

async function MemberPanel({ id, sp, staffCan, staffId, close, here }: { id: string; sp: SP; staffCan: Can; staffId: string; close: string; here: string }) {
  const [u] = (await sql`select u.*, mp.country, mp.city, mp.wp_strikes, (select max("updatedAt") from session where "userId" = u.id) last_seen, (select count(*)::int from session where "userId" = u.id and "expiresAt" > now()) sessions
    from "user" u left join member_admin_profile mp on mp.user_id = u.id where u.id = ${id}`) as Record<string, string | number | boolean | null>[];
  if (!u) return <aside className="panel drawer"><div className="empty"><b>Member not found.</b><a href={close}>Close</a></div></aside>;
  const mtab = ["linked", "activity", "notes"].includes(sp.mtab ?? "") ? sp.mtab! : "overview";
  const tabLink = (t: string) => link("/manage/members/", sp, { mtab: t === "overview" ? undefined : t });
  const [listings, counts, restrictions, warnings, appeals, revealed] = await Promise.all([
    sql`select wp_id, name, path, directory::text directory, verified_at, tier, status from listings where owner_wp_user = ${u.wpUserId as number} order by name limit 20` as unknown as Promise<{ wp_id: number; name: string; path: string; directory: string; verified_at: string; tier: string; status: string }[]>,
    sql`select (select count(*)::int from forum_posts where user_id = ${id}) posts, (select count(*)::int from forum_topics where user_id = ${id}) topics,
      (select count(*)::int from listing_reviews where user_id = ${id}) reviews, (select coalesce(sum(amount), 0)::int from token_ledger where user_id = ${id}) tokens,
      (select coalesce(sum(amount) filter (where amount > 0), 0)::int from token_ledger where user_id = ${id}) earned,
      (select count(*)::int from payments where user_id = ${id}) payments,
      (select count(*)::int from support_messages where lower(email) = lower(${String(u.email)})) cases,
      (select count(*)::int from listing_claims where user_id = ${id}) claims,
      (select count(*)::int from service_orders where lower(email) = lower(${String(u.email)})) orders` as unknown as Promise<{ posts: number; topics: number; reviews: number; tokens: number; earned: number; payments: number; cases: number; claims: number; orders: number }[]>,
    sql`select r.*, c.name by_name from admin_member_restrictions r left join "user" c on c.id = r.created_by where r.user_id = ${id} order by r.starts_at desc` as unknown as Promise<{ id: number; scope: string; reason: string; starts_at: string; ends_at: string | null; lifted_at: string | null; by_name: string | null; lift_reason: string }[]>,
    sql`select w.id, w.policy, w.reason, w.created_at, c.name by_name from member_warnings w left join "user" c on c.id = w.created_by where w.user_id = ${id} order by w.created_at desc` as unknown as Promise<{ id: number; policy: string; reason: string; created_at: string; by_name: string | null }[]>,
    sql`select id, object_type, object_id, status, statement, decision_reason, created_at from moderation_appeals where user_id = ${id} order by created_at desc` as unknown as Promise<{ id: number; object_type: string; object_id: string; status: string; statement: string; decision_reason: string; created_at: string }[]>,
    staffCan.pii ? (sql`select 1 from admin_audit where actor_id = ${staffId} and action = 'member.reveal_contact' and object_id = ${id} and at > now() - interval '10 minutes' limit 1` as unknown as Promise<unknown[]>) : Promise.resolve([]),
  ]);
  const c = counts[0]!;
  const active = restrictions.filter((r) => !r.lifted_at && (!r.ends_at || new Date(r.ends_at) > new Date()));
  const blocker = sendingBlocker();
  const H = () => <><input type="hidden" name="user" value={id} /><input type="hidden" name="return" value={here} /></>;

  return (
    <aside className="panel drawer" aria-label="Member details">
      <div className="drawer-h">
        <span className="avatar" style={{ width: 52, height: 52, fontSize: "1.1rem" }}>{initials(String(u.name))}</span>
        <div style={{ minWidth: 0 }}><h2>{String(u.name)}</h2><div className="muted small">@{String(u.username ?? "—")} · WordPress #{String(u.wpUserId ?? "—")}{u.country ? ` · ${[u.city, u.country].filter(Boolean).join(", ")}` : ""}</div>
          <div className="states">{active.length ? <span className="pill bad">Restricted ({active.map((a) => a.scope).join(", ")})</span> : <span className="pill ok">Active</span>}
            {u.emailVerified ? <span className="pill ok">✓ Email verified</span> : <span className="pill warn">Email not verified</span>}<span className="pill muted">{String(u.role ?? "subscriber")}</span></div></div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <nav className="tabs" aria-label="Member sections">
        {[["overview", "Overview"], ["linked", "Linked records"], ["activity", "Activity"], ["notes", "Notes"]].map(([k, l]) => <a key={k} href={tabLink(k!)} aria-current={mtab === k ? "page" : undefined}>{l}</a>)}
      </nav>

      {mtab === "overview" && (
        <>
          <dl className="kv">
            <dt>Email</dt><dd>{revealed.length ? String(u.email) : maskEmail(String(u.email))}</dd>
            <dt>Joined</dt><dd>{when(String(u.createdAt))}</dd>
            <dt>Last active</dt><dd>{u.last_seen ? ago(String(u.last_seen)) : "Not on the new site yet"} · {String(u.sessions)} open session{u.sessions === 1 ? "" : "s"}</dd>
            {staffCan.tokens && <><dt>Tokens</dt><dd>{c.tokens} spendable · {c.earned} earned lifetime</dd></>}
            {Number(u.wp_strikes) > 0 && <><dt>Spam strikes</dt><dd>{String(u.wp_strikes)} (from WordPress)</dd></>}
          </dl>
          {staffCan.pii && !revealed.length && (
            <form action={revealContact} className="filters"><H />
              <input name="why" placeholder="Why you need the email (logged)" aria-label="Reason for revealing contact" /><button className="btn-a ghost sm">Show email</button></form>
          )}
          {!u.emailVerified && <p className="muted small"><Icon name="mail" size={14} /> Resend verification: {blocker ? `not available yet. ${blocker}` : "use the member's sign-in page; the portal doesn't send verification links."}</p>}

          {staffCan.viewAs && (
            <>
              <h3 style={{ marginTop: 12 }}>View as member</h3>
              <form action={startViewAs} className="filters"><H />
                <input name="reason" required minLength={5} placeholder="Why (e.g. support case #123)" aria-label="Reason for viewing as the member" />
                <button className="btn-a ghost sm"><Icon name="eye" size={16} /> View as member</button>
              </form>
              <p className="muted small">Read-only for 15 minutes and logged. Shows the member&apos;s own pages (profile, listings, posts, tokens); never passwords, private messages or résumés.</p>
            </>
          )}

          <h3 style={{ marginTop: 14 }}>Account controls</h3>
          {active.map((r) => (
            <div key={r.id} className="banner bad" style={{ display: "block", margin: "8px 0" }}>
              <b>{r.scope} restriction</b> since {day(r.starts_at)}{r.ends_at ? `, until ${day(r.ends_at)}` : ", no end date"} by {r.by_name ?? "staff"}: “{r.reason}”
              {staffCan.suspend && (
                <form action={lift} style={{ marginTop: 8 }}><input type="hidden" name="restriction" value={r.id} /><input type="hidden" name="return" value={here} />
                  <div className="filters"><input name="reason" placeholder="Reason for lifting (internal)" aria-label="Reason for lifting" required /><button className="btn-a ghost sm" data-confirm="Lift this restriction?">Restore</button></div>
                  <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify" /> Tell the member by email</label></form>
              )}
            </div>
          ))}
          {staffCan.suspend ? (
            <form action={restrict} style={{ marginTop: 8 }} data-warn>
              <H />
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="scope">Restrict</label><select id="scope" name="scope"><option value="community">Community posting</option><option value="marketplace">Marketplace selling</option><option value="account">Whole account (signs out)</option></select></div>
                <div className="field"><label htmlFor="days">Duration</label><select id="days" name="days"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="0">Until lifted</option></select></div>
              </div>
              <div className="field"><label htmlFor="rreason">Reason <span className="muted">(internal record; the member can appeal)</span></label><input id="rreason" name="reason" required minLength={5} /></div>
              <label className="small" style={{ display: "flex", gap: 6, margin: "4px 0 6px" }}><input type="checkbox" name="notify" defaultChecked /> Send the member a notice</label>
              <div className="field"><label htmlFor="rmsg">Message to the member <span className="muted">(optional; the reason is used if empty)</span></label><textarea id="rmsg" name="member_message" maxLength={2000} style={{ minHeight: 60 }} /></div>
              <button className="btn-a wine" data-confirm="Restrict this account?"><Icon name="shield" size={16} /> Restrict account</button>
              <p className="muted small">{blocker ? `Notices are recorded on the member's record but not emailed yet: ${blocker}` : "Notices are emailed and recorded on the member's record."} Whole-account suspensions block sign-in and end open sessions.</p>
            </form>
          ) : <p className="muted small">You can view this member but not restrict accounts.</p>}
          {staffCan.erase && (
            <details style={{ marginTop: 12 }}>
              <summary className="small">Delete this account permanently</summary>
              <form action={eraseMember} style={{ marginTop: 8 }} data-warn>
                <H />
                <p className="muted small">For confirmed account-deletion requests. This can&apos;t be undone. If the member used Sign in with Apple, their Apple link is cancelled too.</p>
                <div className="field"><label htmlFor="ereason">Reason <span className="muted">(internal record)</span></label><input id="ereason" name="reason" required minLength={5} /></div>
                <div className="field"><label htmlFor="econfirm">Type DELETE to confirm</label><input id="econfirm" name="confirm" required pattern="DELETE" autoComplete="off" /></div>
                <button className="btn-a wine" data-confirm="Permanently delete this account? This can't be undone.">Delete account</button>
              </form>
            </details>
          )}
          {(active.length > 0 || warnings.length > 0) && (
            <form action={openAppeal} style={{ marginTop: 12 }}>
              <H />
              <h3>Record an appeal</h3>
              <div className="field"><label htmlFor="aobj">Appealing</label><select id="aobj" name="object">
                {active.map((r) => <option key={`r${r.id}`} value={`restriction:${r.id}`}>{r.scope} restriction of {day(r.starts_at)}</option>)}
                {warnings.map((w) => <option key={`w${w.id}`} value={`warning:${w.id}`}>Warning: {w.policy} ({day(w.created_at)})</option>)}
              </select></div>
              <div className="field"><label htmlFor="astmt">Member&apos;s statement</label><textarea id="astmt" name="statement" required minLength={5} maxLength={4000} style={{ minHeight: 60 }} /></div>
              <button className="btn-a ghost sm">Open appeal</button>
            </form>
          )}
        </>
      )}

      {mtab === "linked" && (
        <>
          <div className="grid g2" style={{ gap: 10, margin: "8px 0 14px" }}>
            {([["book", listings.length, "Listings owned", null], ["chat", c.posts, `Forum posts (${c.topics} conversations)`, `/manage/community/?q=${encodeURIComponent(String(u.username ?? u.name))}`], ["star", c.reviews, "Listing reviews", null], ["headset", c.cases, "Support messages", `/manage/support/?q=${encodeURIComponent(String(u.email))}`], ["file", c.claims, "Ownership claims", "/manage/inbox/?type=claim"], ["megaphone", c.orders, "Promotion & listing orders", "/manage/inbox/?type=advert"], ...(staffCan.finance ? [["card", c.payments, "Payments", "/manage/finance/"]] : [])] as [string, number, string, string | null][]).map(([ic, n, l, href]) => {
              const body = <><Icon name={ic} /><span><b>{n}</b><span className="sub" style={{ display: "block", fontSize: ".8rem", color: "var(--a-muted)" }}>{l}</span></span></>;
              return href && n > 0 ? <a key={l} className="panel" href={href} style={{ padding: "10px 12px", display: "flex", gap: 10, alignItems: "center", color: "inherit", textDecoration: "none" }}>{body}</a>
                : <div key={l} className="panel" style={{ padding: "10px 12px", display: "flex", gap: 10, alignItems: "center" }}>{body}</div>;
            })}
          </div>
          {listings.length > 0 ? (<><h3>Organizations</h3><ul className="list">{listings.map((l) => (
            <li key={l.wp_id}><span className="ico"><Icon name="book" /></span><span className="grow"><b dangerouslySetInnerHTML={{ __html: l.name }} /><span>{l.directory} · Owner · {l.status === "publish" ? "published" : l.status} · {l.verified_at ? `verified ${l.verified_at}` : "not verified"} · {l.tier || "free"} plan</span></span><a href={l.path} target="_blank" rel="noopener" aria-label="Open listing"><Icon name="external" size={16} /></a></li>
          ))}</ul></>) : <p className="muted small">No listings owned.</p>}
          <p className="muted small">Survey participation and answers are never linked to member profiles.</p>
        </>
      )}

      {mtab === "activity" && (
        <>
          {restrictions.length + warnings.length + appeals.length > 0 && (
            <>
              <h3>Moderation history</h3>
              <ul className="timeline">
                {restrictions.map((r) => <li key={`r${r.id}`}><b>{r.scope} restriction</b> by {r.by_name ?? "staff"}: “{r.reason}”{r.lifted_at ? ` · lifted: ${r.lift_reason}` : ""}<span className="muted">{when(r.starts_at)}</span></li>)}
                {warnings.map((w) => <li key={`w${w.id}`}><b>Warning</b> ({w.policy}) by {w.by_name ?? "staff"}: “{w.reason}”<span className="muted">{when(w.created_at)}</span></li>)}
                {appeals.map((a) => <li key={`a${a.id}`}><b>Appeal</b> on {a.object_type} · <span className={`pill ${a.status === "open" ? "warn" : a.status === "overturned" ? "ok" : "muted"}`}>{a.status}</span>{a.decision_reason ? ` · ${a.decision_reason}` : ""}<span className="muted">{when(a.created_at)}</span></li>)}
              </ul>
            </>
          )}
          <h3 style={{ marginTop: 12 }}>Messages to the member</h3>
          <RecordMessages type="member" id={id} />
          <h3 style={{ marginTop: 12 }}>Account activity</h3>
          <RecordTimeline type="member" id={id} extra={[{ at: String(u.createdAt), text: "Account created on WordPress" }]} />
        </>
      )}

      {mtab === "notes" && (
        <>
          <form action={memberNote}>
            <H />
            <div className="field note-mode"><label htmlFor="mnote">Internal note <span className="muted">(staff only, never sent)</span></label><textarea id="mnote" name="note" required minLength={2} maxLength={5000} data-draft={`member-note-${id}`} /></div>
            <button className="btn-a ghost sm">Add note</button>
          </form>
          <NotesList id={id} />
        </>
      )}
    </aside>
  );
}

async function NotesList({ id }: { id: string }) {
  const notes = (await sql`select n.body, n.created_at, u.name from admin_notes n left join "user" u on u.id = n.author_id where n.object_type = 'member' and n.object_id = ${id} order by n.created_at desc limit 50`) as { body: string; created_at: string; name: string | null }[];
  if (!notes.length) return <p className="muted small">No internal notes yet.</p>;
  return <ul className="convo">{notes.map((n, i) => <li key={i} className="note"><div className="meta"><b>{n.name ?? "Staff"}</b> · {when(n.created_at)}</div>{n.body}</li>)}</ul>;
}
