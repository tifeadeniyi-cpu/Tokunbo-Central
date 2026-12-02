import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { day, ago, when, initials, maskEmail } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { restrict, lift, revealContact } from "./actions";

export const metadata: Metadata = { title: "Members & Organizations" };
type SP = { tab?: string; q?: string; page?: string; open?: string; ok?: string; err?: string };
const PER = 25;

export default async function Members({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("members.view", "/manage/members/");
  const sp = await searchParams;
  const tab = ["all", "new", "restricted", "staff", "organizations", "requests"].includes(sp.tab ?? "") ? sp.tab! : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = pageNum(sp.page);
  const like = `%${q}%`;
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
      where (${q} = '' or u.name ilike ${like} or u.username ilike ${like} or u.email ilike ${like})
        and (${tab} <> 'new' or u."createdAt" > now() - interval '30 days')
        and (${tab} <> 'staff' or u.role in ('administrator','editor') or exists (select 1 from admin_staff_roles r where r.user_id = u.id))
        and (${tab} <> 'restricted' or exists (select 1 from admin_member_restrictions r where r.user_id = u.id and r.lifted_at is null and (r.ends_at is null or r.ends_at > now())))
      order by u."createdAt" desc limit ${PER + 1} offset ${(page - 1) * PER}`) as Row[];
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
        <section className="panel">
          <nav className="tabs">
            {[["all", "All members"], ["new", "New"], ["restricted", "Restricted"], ["staff", "Staff"], ["organizations", "Organizations"], ["requests", "Account requests"]].map(([k, l]) => (
              <a key={k} href={link("/manage/members/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>
            ))}
          </nav>
          {tab !== "requests" && (
            <form className="filters" method="get"><input type="hidden" name="tab" value={tab} />
              <input type="search" name="q" defaultValue={q} placeholder={tab === "organizations" ? "Search organization name" : "Search name, username or email"} aria-label="Search" />
              <button className="btn-a ghost">Search</button></form>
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
          <div className="pager"><span>Page {page}</span>
            {page > 1 && <a className="btn-a ghost sm" href={link("/manage/members/", sp, { page: String(page - 1) })}>Previous</a>}
            {more && <a className="btn-a wine sm" href={link("/manage/members/", sp, { page: String(page + 1) })}>Next</a>}</div>
        </section>
        {openId && <MemberPanel id={openId} staffCan={{ suspend: can(staff, "members.suspend"), pii: can(staff, "members.pii"), tokens: can(staff, "tokens.view"), finance: can(staff, "finance.view") }} staffId={staff.id} close={link("/manage/members/", sp, { open: undefined })} here={here} />}
      </div>
    </>
  );
}

async function MemberPanel({ id, staffCan, staffId, close, here }: { id: string; staffCan: { suspend: boolean; pii: boolean; tokens: boolean; finance: boolean }; staffId: string; close: string; here: string }) {
  const [u] = (await sql`select u.*, (select max("updatedAt") from session where "userId" = u.id) last_seen, (select count(*)::int from session where "userId" = u.id and "expiresAt" > now()) sessions
    from "user" u where u.id = ${id}`) as Record<string, string | number | boolean | null>[];
  if (!u) return <aside className="panel drawer"><p>Member not found.</p><a href={close}>Close</a></aside>;
  const [listings, counts, restrictions, revealed] = await Promise.all([
    sql`select wp_id, name, path, directory::text directory, verified_at, tier from listings where owner_wp_user = ${u.wpUserId as number} order by name limit 20` as unknown as Promise<{ wp_id: number; name: string; path: string; directory: string; verified_at: string; tier: string }[]>,
    sql`select (select count(*)::int from forum_posts where user_id = ${id}) posts, (select count(*)::int from forum_topics where user_id = ${id}) topics,
      (select count(*)::int from listing_reviews where user_id = ${id}) reviews, (select coalesce(sum(amount), 0)::int from token_ledger where user_id = ${id}) tokens,
      (select coalesce(sum(amount) filter (where amount > 0), 0)::int from token_ledger where user_id = ${id}) earned,
      (select count(*)::int from payments where user_id = ${id}) payments,
      (select count(*)::int from support_messages where lower(email) = lower(${String(u.email)})) cases,
      (select count(*)::int from listing_claims where user_id = ${id}) claims` as unknown as Promise<{ posts: number; topics: number; reviews: number; tokens: number; earned: number; payments: number; cases: number; claims: number }[]>,
    sql`select r.*, c.name by_name from admin_member_restrictions r left join "user" c on c.id = r.created_by where r.user_id = ${id} order by r.starts_at desc` as unknown as Promise<{ id: number; scope: string; reason: string; starts_at: string; ends_at: string | null; lifted_at: string | null; by_name: string | null; lift_reason: string }[]>,
    staffCan.pii ? (sql`select 1 from admin_audit where actor_id = ${staffId} and action = 'member.reveal_contact' and object_id = ${id} and at > now() - interval '10 minutes' limit 1` as unknown as Promise<unknown[]>) : Promise.resolve([]),
  ]);
  const c = counts[0]!;
  const active = restrictions.filter((r) => !r.lifted_at && (!r.ends_at || new Date(r.ends_at) > new Date()));
  return (
    <aside className="panel drawer" aria-label="Member details">
      <div className="drawer-h">
        <span className="avatar" style={{ width: 52, height: 52, fontSize: "1.1rem" }}>{initials(String(u.name))}</span>
        <div><h2>{String(u.name)}</h2><div className="muted small">@{String(u.username ?? "—")} · WordPress #{String(u.wpUserId ?? "—")}</div>
          <div className="states">{active.length ? <span className="pill bad">Restricted ({active.map((a) => a.scope).join(", ")})</span> : <span className="pill ok">Active</span>}
            {u.emailVerified ? <span className="pill ok">✓ Email verified</span> : <span className="pill warn">Email not verified</span>}<span className="pill muted">{String(u.role ?? "subscriber")}</span></div></div>
        <div className="x"><a href={close} aria-label="Close"><Icon name="close" size={18} /></a></div>
      </div>
      <dl className="kv">
        <dt>Email</dt><dd>{revealed.length ? String(u.email) : maskEmail(String(u.email))}</dd>
        <dt>Joined</dt><dd>{when(String(u.createdAt))}</dd>
        <dt>Last active</dt><dd>{u.last_seen ? ago(String(u.last_seen)) : "Not on the new site yet"} · {String(u.sessions)} open session{u.sessions === 1 ? "" : "s"}</dd>
        {staffCan.tokens && <><dt>Tokens</dt><dd>{c.tokens} spendable · {c.earned} earned lifetime</dd></>}
      </dl>
      {staffCan.pii && !revealed.length && (
        <form action={revealContact} className="filters"><input type="hidden" name="user" value={id} /><input type="hidden" name="return" value={here} />
          <input name="why" placeholder="Why you need the email (logged)" aria-label="Reason for revealing contact" /><button className="btn-a ghost sm">Show email</button></form>
      )}
      <h3>Linked activity</h3>
      <div className="grid g2" style={{ gap: 10, margin: "8px 0 14px" }}>
        {[["book", listings.length, "Listings owned"], ["chat", c.posts, `Forum posts (${c.topics} conversations)`], ["star", c.reviews, "Listing reviews"], ["headset", c.cases, "Support messages"], ["file", c.claims, "Ownership claims"], ...(staffCan.finance ? [["card", c.payments, "Payments"]] : [])].map(([ic, n, l]) => (
          <div key={String(l)} className="panel" style={{ padding: "10px 12px", display: "flex", gap: 10, alignItems: "center" }}><Icon name={String(ic)} /><span><b>{String(n)}</b><span className="sub" style={{ display: "block", fontSize: ".8rem", color: "var(--a-muted)" }}>{String(l)}</span></span></div>
        ))}
      </div>
      {listings.length > 0 && (<><h3>Organization membership</h3><ul className="list">{listings.map((l) => (
        <li key={l.wp_id}><span className="ico"><Icon name="book" /></span><span className="grow"><b dangerouslySetInnerHTML={{ __html: l.name }} /><span>{l.directory} · Owner · {l.verified_at ? `verified ${l.verified_at}` : "not verified"} · {l.tier || "free"} tier</span></span><a href={l.path} target="_blank" rel="noopener"><Icon name="external" size={16} /></a></li>
      ))}</ul></>)}
      <h3 style={{ marginTop: 14 }}>Account controls</h3>
      {active.map((r) => (
        <div key={r.id} className="banner bad" style={{ display: "block", margin: "8px 0" }}>
          <b>{r.scope} restriction</b> since {day(r.starts_at)}{r.ends_at ? `, until ${day(r.ends_at)}` : ", no end date"} by {r.by_name ?? "staff"}: “{r.reason}”
          {staffCan.suspend && (
            <form action={lift} className="filters" style={{ marginTop: 8 }}><input type="hidden" name="restriction" value={r.id} /><input type="hidden" name="return" value={here} />
              <input name="reason" placeholder="Reason for lifting" aria-label="Reason for lifting" required /><button className="btn-a ghost sm">Restore</button></form>
          )}
        </div>
      ))}
      {staffCan.suspend ? (
        <form action={restrict} style={{ marginTop: 8 }}>
          <input type="hidden" name="user" value={id} /><input type="hidden" name="return" value={here} />
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="scope">Restrict</label><select id="scope" name="scope"><option value="community">Community posting</option><option value="marketplace">Marketplace selling</option><option value="account">Whole account (signs out)</option></select></div>
            <div className="field"><label htmlFor="days">Duration</label><select id="days" name="days"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="0">Until lifted</option></select></div>
          </div>
          <div className="field"><label htmlFor="rreason">Reason (the member can appeal)</label><input id="rreason" name="reason" required minLength={5} /></div>
          <button className="btn-a wine"><Icon name="shield" size={16} /> Restrict account</button>
          <p className="muted small">Whole-account suspensions block sign-in and end open sessions. Community and marketplace scopes are recorded now; enforcing them on posting and selling follows when those features move to the new app.</p>
        </form>
      ) : <p className="muted small">You can view this member but not restrict accounts.</p>}
      <p className="muted small">No password or private-message access exists in this portal. “View as member” comes with member profiles on the new site.</p>
      <h3 style={{ marginTop: 14 }}>Recent account activity</h3>
      <RecordTimeline type="member" id={id} extra={[{ at: String(u.createdAt), text: "Account created on WordPress" }]} />
    </aside>
  );
}
