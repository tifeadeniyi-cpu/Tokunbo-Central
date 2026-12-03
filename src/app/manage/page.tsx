import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { queueCounts, queueList, QUEUE_TYPES, STATE_LABEL, type QueueType } from "@/lib/admin/queue";
import { money, ago, dueLabel, when, day } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { Flash } from "@/lib/admin/work";

export const metadata: Metadata = { title: "Dashboard" };

const RANGES = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days" } as const;
// Refresh schedule of each feed the new app builds (src/lib/feeds); a feed is stale at twice its interval.
const FEEDS: Record<string, { label: string; every: number }> = {
  markets: { label: "Markets (stocks)", every: 15 * 60 }, "diaspora-feed": { label: "Diaspora news", every: 3600 },
  fashion: { label: "Fashion feed", every: 6 * 3600 }, music: { label: "Music feed", every: 12 * 3600 },
};
const TYPE_ICON: Record<string, string> = { claim: "book", listing: "book", review: "star", story: "file", forum: "chat", flag: "shield", advert: "megaphone", dirsub: "book" };

export default async function CommandCenter({ searchParams }: { searchParams: Promise<{ range?: string; tab?: string; q?: string; denied?: string; ok?: string; err?: string }> }) {
  const staff = await requireCap("portal.view", "/manage/");
  const sp = await searchParams;
  const range = (sp.range && sp.range in RANGES ? sp.range : "30") as keyof typeof RANGES;
  const tab = ["today", "team", "activity"].includes(sp.tab ?? "") ? sp.tab! : "today";
  const qtab = ["all", "mine", "overdue"].includes(sp.q ?? "") ? sp.q! : "all";
  const days = Number(range);
  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const seeQueue = can(staff, "queue.review") && types.length > 0;
  const seeMoney = can(staff, "finance.view");

  const [counts, queue, revenue, unfulfilled, active, scheduled, events, feeds, activity, attention, workload] = await Promise.all([
    seeQueue ? queueCounts(staff.id, types) : null,
    seeQueue ? queueList({ tab: qtab, me: staff.id, types, page: 1 }) : null,
    seeMoney ? (sql`select product_type, currency, sum(amount_minor)::bigint gross,
        sum(case when refund_state = 'refunded' then amount_minor else 0 end)::bigint refunded, count(*)::int n
      from payments where paid_at > now() - make_interval(days => ${days}) group by 1, 2 order by gross desc` as unknown as Promise<{ product_type: string; currency: string; gross: number; refunded: number; n: number }[]>) : [],
    seeMoney ? (sql`select count(*)::int n from payments where amount_minor > 0 and fulfillment in ('unfulfilled','in_progress') and refund_state = 'none'` as unknown as Promise<{ n: number }[]>) : [],
    can(staff, "members.view") ? (sql`select count(distinct "userId")::int n from session where "updatedAt" > now() - make_interval(days => ${days})` as unknown as Promise<{ n: number }[]>) : [],
    sql`select p.wp_id, p.title, coalesce(e.scheduled_for, p.published_at) at, coalesce(e.workflow, 'scheduled') workflow from posts p left join editorial_items e on e.source = 'post' and e.ref = p.wp_id::text
      where (p.status = 'future' or e.workflow = 'scheduled' or (e.scheduled_for is not null and e.workflow in ('approved','in_review','draft'))) and p.status <> 'publish' and coalesce(e.scheduled_for, p.published_at) > now() - interval '1 day'
      order by 3 limit 4` as unknown as Promise<{ wp_id: number; title: string; at: string; workflow: string }[]>,
    sql`select title, path, starts_at from events where status = 'publish' and starts_at > now() order by starts_at limit 2` as unknown as Promise<{ title: string; path: string; starts_at: string }[]>,
    sql`select key, updated_at, extract(epoch from now() - updated_at)::int age from feed_cache` as unknown as Promise<{ key: string; updated_at: string; age: number }[]>,
    can(staff, "audit.view") || tab === "activity" ? (sql`select at, actor_label, action, object_type, object_id, reason from admin_audit
      where ${can(staff, "audit.view")} or actor_id = ${staff.id} order by at desc limit 15` as unknown as Promise<{ at: string; actor_label: string; action: string; object_type: string; object_id: string; reason: string }[]>) : [],
    sql`select
        (select count(*)::int from posts p left join editorial_items e on e.source = 'post' and e.ref = p.wp_id::text
          where p.status <> 'publish' and coalesce(e.workflow, '') <> 'archived' and coalesce(e.consent_ref, '') = ''
            and exists (select 1 from post_terms pt join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = pt.taxonomy where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.name ~* 'spotlight|community voices|reader')) consent,
        (select count(*)::int from service_orders where review_status = 'approved' and fulfillment in ('not_started','scheduled') and not is_test) unfulfilled_orders,
        (select count(*)::int from admin_messages where status in ('not_sent','failed') and created_at > now() - interval '7 days') undelivered,
        (select count(*)::int from support_messages where status in ('new','open','waiting') and (topic ilike '%privacy%' or subject ~* 'privacy|delete my|my data')) privacy,
        (select count(*)::int from media where blob_url is null) media_on_wp, (select count(*)::int from media) media_total,
        (select count(*)::int from posts where status = 'publish' and path like '/?%') bad_paths` as unknown as Promise<{ consent: number; unfulfilled_orders: number; undelivered: number; privacy: number; media_on_wp: number; media_total: number; bad_paths: number }[]>,
    tab === "team" && can(staff, "queue.assign") ? (sql`select coalesce(u.name, 'Unassigned') who, count(*)::int n from admin_work w left join "user" u on u.id = w.assignee_id group by 1 order by n desc` as unknown as Promise<{ who: string; n: number }[]>) : [],
  ]);

  const byCur = new Map<string, number>();
  for (const r of revenue) byCur.set(r.currency, (byCur.get(r.currency) ?? 0) + Number(r.gross) - Number(r.refunded));
  const net = [...byCur.entries()];
  const maxGross = Math.max(1, ...revenue.map((r) => Number(r.gross)));
  const unf = unfulfilled[0]?.n ?? 0;
  const att = attention[0]!;
  const create: [string, string, string][] = [
    ...(can(staff, "content.edit") ? [["/manage/content/?new=1", "Article", "file"]] as [string, string, string][] : []),
    ...(can(staff, "community.moderate") ? [["/manage/community/?new=announcement", "Community announcement", "megaphone"]] as [string, string, string][] : []),
    ...(can(staff, "directory.manage") ? [["/manage/directory/?new=listing", "Directory listing", "book"]] as [string, string, string][] : []),
    ...(can(staff, "support.handle") ? [["/manage/support/?tab=replies", "Saved reply", "chat"], ["/manage/support/?tab=help", "Help article", "headset"]] as [string, string, string][] : []),
  ];

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Dashboard</h1>
          <p>What needs attention, who owns it, and what is due.</p>
        </div>
        <div className="actions">
          <form method="get" className="filters" style={{ margin: 0 }}>
            <input type="hidden" name="tab" value={tab} />
            <select name="range" defaultValue={range} aria-label="Date range">
              {Object.entries(RANGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="btn-a ghost">Apply</button>
          </form>
          {create.length > 0 && (
            <details className="menu">
              <summary className="btn-a"><Icon name="plus" size={18} /> Create new</summary>
              <div className="menu-pop right">{create.map(([href, label, ic]) => <a key={href} href={href}><Icon name={ic} size={16} /> {label}</a>)}</div>
            </details>
          )}
        </div>
      </div>
      {sp.denied && <div className="flash err" role="alert">You don&apos;t have permission for that workspace ({sp.denied}). Ask an owner to add the right role in Settings.</div>}
      <Flash ok={sp.ok} err={sp.err} />

      <section className="grid g4" aria-label="Key figures">
        {seeMoney && (
          <a className="panel kpi" href="/manage/finance/">
            <span className="ico"><Icon name="money" /></span>
            <span><span className="lbl">Net revenue</span>
              <span className="val">{net.length === 0 ? money(0) : net.length === 1 ? money(net[0]![1], net[0]![0]) : `${net.length} currencies`}</span>
              <span className="sub">After refunds · {RANGES[range].toLowerCase()} · from recorded Stripe payments</span></span>
          </a>
        )}
        {can(staff, "members.view") && (
          <a className="panel kpi" href="/manage/members/">
            <span className="ico"><Icon name="users" /></span>
            <span><span className="lbl">Active members</span><span className="val">{active[0]?.n ?? 0}</span>
              <span className="sub">Signed in on the new site · {RANGES[range].toLowerCase()}</span></span>
          </a>
        )}
        {seeQueue && counts && (
          <a className="panel kpi" href="/manage/inbox/">
            <span className="ico"><Icon name="inbox" /></span>
            <span><span className="lbl">Awaiting approval</span><span className="val">{counts.open}</span>
              <span className="sub">{counts.mine} assigned to you · {counts.overdue} overdue</span></span>
          </a>
        )}
        {seeMoney && (
          <a className="panel kpi" href="/manage/finance/?tab=unfulfilled">
            <span className="ico"><Icon name="box" /></span>
            <span><span className="lbl">Paid, not fulfilled</span><span className="val">{unf}</span>
              <span className="sub">Paid orders with no delivery recorded</span></span>
          </a>
        )}
      </section>

      {seeQueue && counts && (counts.overdue > 0 ? (
        <div className="banner"><Icon name="alert" /> {counts.overdue} {counts.overdue === 1 ? "commitment is" : "commitments are"} overdue <a href="/manage/inbox/?tab=overdue">Review now →</a></div>
      ) : (
        <div className="banner info"><Icon name="check" /> Nothing is overdue. Service-commitment timers only run for queue types switched on in Settings. <a href="/manage/settings/?tab=commitments">Commitments →</a></div>
      ))}

      <nav className="tabs" aria-label="Command Center views">
        {[["today", "Today"], ["team", "Team workload"], ["activity", "Activity"]].map(([k, l]) => (
          <a key={k} href={`/manage/?tab=${k}&range=${range}`} aria-current={tab === k ? "page" : undefined}>{l}</a>
        ))}
      </nav>

      {tab === "team" ? (
        <section className="panel">
          <div className="panel-h"><h2>Team workload</h2></div>
          {!can(staff, "queue.assign") ? <p className="muted">Team workload is visible to people who can assign work.</p> : workload.length === 0 ? (
            <div className="empty"><b>No work has been assigned yet.</b>Assign items from the Approval Inbox and they appear here by owner.</div>
          ) : (
            <table className="tbl"><thead><tr><th>Owner</th><th className="num">Open items</th></tr></thead>
              <tbody>{workload.map((w) => <tr key={w.who}><td>{w.who}</td><td className="num">{w.n}</td></tr>)}</tbody></table>
          )}
        </section>
      ) : tab === "activity" ? (
        <section className="panel">
          <div className="panel-h"><h2>Activity</h2>{can(staff, "audit.view") && <a href="/manage/settings/?tab=audit">Full audit log →</a>}</div>
          {activity.length === 0 ? <div className="empty"><b>No staff actions recorded yet.</b>Every approval, assignment and change made in this portal is logged here.</div> : (
            <ul className="timeline">{activity.map((a, i) => (
              <li key={i}><b>{a.actor_label}</b> {a.action.replace(/[._]/g, " ")} · {a.object_type} {a.object_id}{a.reason ? ` · “${a.reason}”` : ""}<span className="muted">{when(a.at)}</span></li>
            ))}</ul>
          )}
        </section>
      ) : (
        <div className="grid g-wide">
          {seeQueue && queue && (
            <section className="panel">
              <div className="panel-h"><h2>Priority work queue</h2><a href={`/manage/inbox/${qtab === "all" ? "" : `?tab=${qtab}`}`}>View all →</a></div>
              <nav className="seg" aria-label="Queue filter" style={{ marginBottom: 10 }}>
                {[["all", `All (${counts?.open ?? 0})`], ["mine", `Assigned to me (${counts?.mine ?? 0})`], ["overdue", `Overdue (${counts?.overdue ?? 0})`]].map(([k, l]) => <a key={k} href={`/manage/?range=${range}${k === "all" ? "" : `&q=${k}`}`} aria-current={qtab === k ? "page" : undefined}>{l}</a>)}
              </nav>
              {queue.rows.length === 0 ? <div className="empty"><b>{qtab === "mine" ? "Nothing is assigned to you." : qtab === "overdue" ? "Nothing is overdue." : "The queue is empty."}</b>New submissions, claims, orders and flagged posts land here.</div> : (
                <div className="tbl-wrap"><table className="tbl">
                  <thead><tr><th>Item</th><th>Team</th><th>Due</th><th>Status</th><th></th></tr></thead>
                  <tbody>{queue.rows.slice(0, 6).map((r) => {
                    const d = dueLabel(r.due_at);
                    return (
                      <tr key={r.type + r.id}>
                        <td><span style={{ display: "flex", gap: 10 }}><span className="avatar sm" aria-hidden><Icon name={TYPE_ICON[r.type] ?? "inbox"} size={14} /></span>
                          <span><a className="ttl" href={`/manage/inbox/?open=${r.type}:${r.id}`}>{r.title}</a><span className="sub">{QUEUE_TYPES[r.type].label} · {ago(r.received_at)}</span></span></span></td>
                        <td>{QUEUE_TYPES[r.type].team}</td>
                        <td className={`nowrap ${d.tone === "bad" ? "t-bad" : d.tone === "warn" ? "t-warn" : "muted"}`}>{d.text}</td>
                        <td><span className={`pill ${r.escalated ? "bad" : r.state === "pending" || r.state === "open" || r.state === "draft" ? "warn" : ""}`}>{r.escalated ? "Escalated" : STATE_LABEL[r.state] ?? r.state.replace(/_/g, " ")}</span></td>
                        <td><a href={`/manage/inbox/?open=${r.type}:${r.id}`}>Review →</a></td>
                      </tr>
                    );
                  })}</tbody>
                </table></div>
              )}
            </section>
          )}
          {seeMoney && (
            <section className="panel">
              <div className="panel-h"><h2>Revenue by product</h2></div>
              <p className="muted small" style={{ marginTop: -8 }}>Gross = what customers paid, before refunds and Stripe fees. Net (top card) = gross minus refunds. Per currency, never summed across currencies · {RANGES[range].toLowerCase()}</p>
              {revenue.length === 0 ? <div className="empty"><b>No payments in this period.</b>Payments appear when Stripe confirms a checkout.</div> : (
                <ul className="list">{revenue.map((r) => (
                  <li key={r.product_type + r.currency}>
                    <span className="grow"><b>{r.product_type.replace(/_/g, " ") || "other"}</b><span>{r.n} payment{r.n === 1 ? "" : "s"}{Number(r.refunded) ? ` · ${money(r.refunded, r.currency)} refunded` : ""}</span>
                      <span className="bar" style={{ display: "block", marginTop: 6 }}><i style={{ width: `${Math.max(3, (Number(r.gross) / maxGross) * 100)}%` }} /></span></span>
                    <b>{money(r.gross, r.currency)}</b>
                  </li>
                ))}</ul>
              )}
              <p style={{ textAlign: "right", margin: "10px 0 0" }}><a href="/manage/finance/">View finance →</a></p>
            </section>
          )}
        </div>
      )}

      {tab === "today" && (
        <div className="grid g2">
          <section className="panel">
            <div className="panel-h"><h2>Publishing &amp; delivery</h2>{can(staff, "content.edit") && <a href="/manage/content/?view=calendar">Open calendar →</a>}</div>
            <ul className="list">
              {scheduled.map((p) => <li key={p.wp_id}><span className="ico"><Icon name="file" /></span><span className="grow"><a href={`/manage/content/?type=article&open=post:${p.wp_id}`}><b dangerouslySetInnerHTML={{ __html: p.title }} /></a><span>{p.workflow === "scheduled" ? "Scheduled article" : `Planned · ${p.workflow.replace("_", " ")}`}</span></span><span className={`pill ${p.workflow === "scheduled" ? "" : "warn"}`}>{day(p.at)}</span></li>)}
              {events.map((e) => <li key={e.path}><span className="ico"><Icon name="calendar" /></span><span className="grow"><b dangerouslySetInnerHTML={{ __html: e.title }} /><span>Upcoming event</span></span><span className="pill">{day(e.starts_at)}</span></li>)}
              <li><span className="ico"><Icon name="user" /></span><span className="grow"><b>Spotlights awaiting consent</b><span>Unpublished reader and spotlight stories with no consent record</span></span>{att.consent ? <a className="pill warn" href="/manage/content/?type=article&status=draft">{att.consent}</a> : <span className="pill ok">0</span>}</li>
              <li><span className="ico"><Icon name="megaphone" /></span><span className="grow"><b>Approved orders not yet delivered</b><span>Promotions and listing orders approved but not marked delivered</span></span>{att.unfulfilled_orders ? <a className="pill warn" href="/manage/inbox/?type=advert&tab=completed">{att.unfulfilled_orders}</a> : <span className="pill ok">0</span>}</li>
            </ul>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>Platform attention</h2>{can(staff, "settings.system") && <a href="/manage/settings/?tab=health">System health →</a>}</div>
            <ul className="list">
              {Object.entries(FEEDS).map(([k, f]) => {
                const row = feeds.find((x) => x.key === k);
                const stale = !row || row.age > f.every * 2;
                return (
                  <li key={k}><span className="ico"><Icon name="refresh" /></span>
                    <span className="grow"><b>{f.label}</b><span>{row ? `Last refreshed ${when(row.updated_at)}` : "Not built on this database yet"}</span></span>
                    <span className={`pill ${stale ? "warn" : "ok"}`}>{stale ? "Check freshness" : "Fresh"}</span></li>
                );
              })}
              <li><span className="ico"><Icon name="mail" /></span><span className="grow"><b>Undelivered messages</b><span>Last 7 days: not sent or failed</span></span>{att.undelivered ? <a className="pill warn" href="/manage/support/?tab=delivery">{att.undelivered}</a> : <span className="pill ok">0</span>}</li>
              <li><span className="ico"><Icon name="lock" /></span><span className="grow"><b>Privacy and data requests</b><span>Open support cases asking about personal data</span></span>{att.privacy ? <a className="pill warn" href="/manage/members/?tab=requests">{att.privacy}</a> : <span className="pill ok">0</span>}</li>
              <li><span className="ico"><Icon name="image" /></span><span className="grow"><b>Import status</b><span>{att.media_on_wp} of {att.media_total} files still served from WordPress · {att.bad_paths} published articles without a clean address</span></span><span className={`pill ${att.bad_paths ? "warn" : "muted"}`}>{att.bad_paths ? "Check" : "Until cutover"}</span></li>
              <li><span className="ico"><Icon name="card" /></span><span className="grow"><b>Payment callbacks</b><span>Stripe webhooks still land on WordPress until payments move to the new app</span></span><span className="pill muted">On WordPress</span></li>
              {can(staff, "icount.view") || can(staff, "settings.system") ? (
                <li><span className="ico"><Icon name="layers" /></span><span className="grow"><b>iCount publication policy</b><span>Groups under the threshold are hidden in every aggregate</span></span><a className="pill warn" href="/manage/icount/?tab=policy">Review required</a></li>
              ) : null}
            </ul>
          </section>
        </div>
      )}

      <section className="panel quick">
        <h2>Quick actions</h2>
        {seeQueue && <a className="btn-a ghost" href="/manage/inbox/"><Icon name="inbox" size={18} /> Review submissions</a>}
        {can(staff, "content.edit") && <a className="btn-a ghost" href="/manage/content/?new=1"><Icon name="pencil" size={18} /> Write an article</a>}
        {can(staff, "content.edit") && <a className="btn-a ghost" href="/manage/content/media/?alt=missing"><Icon name="image" size={18} /> Fix missing alt text</a>}
        {can(staff, "community.moderate") && <a className="btn-a ghost" href="/manage/community/?tab=reports"><Icon name="flag" size={18} /> Review reports</a>}
        {can(staff, "members.view") && <a className="btn-a ghost" href="/manage/members/?tab=new"><Icon name="users" size={18} /> New members</a>}
        {can(staff, "support.handle") && <a className="btn-a ghost" href="/manage/support/"><Icon name="headset" size={18} /> Open support</a>}
      </section>
    </>
  );
}
