import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { queueCounts, queueList, QUEUE_TYPES, type QueueType } from "@/lib/admin/queue";
import { money, ago, dueLabel, when, day } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { Flash } from "@/lib/admin/work";

export const metadata: Metadata = { title: "Command Center" };

const RANGES = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days" } as const;
// Refresh schedule of each feed the new app builds (src/lib/feeds); a feed is stale at twice its interval.
const FEEDS: Record<string, { label: string; every: number }> = {
  markets: { label: "Markets (stocks)", every: 15 * 60 }, "diaspora-feed": { label: "Diaspora news", every: 3600 },
  fashion: { label: "Fashion feed", every: 6 * 3600 }, music: { label: "Music feed", every: 12 * 3600 },
};
const TYPE_ICON: Record<string, string> = { claim: "book", listing: "book", review: "star", story: "file", forum: "chat", flag: "shield" };

export default async function CommandCenter({ searchParams }: { searchParams: Promise<{ range?: string; tab?: string; denied?: string; ok?: string; err?: string }> }) {
  const staff = await requireCap("portal.view", "/manage/");
  const sp = await searchParams;
  const range = (sp.range && sp.range in RANGES ? sp.range : "30") as keyof typeof RANGES;
  const tab = ["today", "mine", "team", "activity"].includes(sp.tab ?? "") ? sp.tab! : "today";
  const days = Number(range);
  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const seeQueue = can(staff, "queue.review") && types.length > 0;
  const seeMoney = can(staff, "finance.view");

  const [counts, queue, revenue, unfulfilled, active, scheduled, events, feeds, activity, workload] = await Promise.all([
    seeQueue ? queueCounts(staff.id, types) : null,
    seeQueue ? queueList({ tab: tab === "mine" ? "mine" : "all", me: staff.id, types, page: 1 }) : null,
    seeMoney ? (sql`select product_type, currency, sum(amount_minor)::bigint gross,
        sum(case when refund_state = 'refunded' then amount_minor else 0 end)::bigint refunded, count(*)::int n
      from payments where paid_at > now() - make_interval(days => ${days}) group by 1, 2 order by gross desc` as unknown as Promise<{ product_type: string; currency: string; gross: number; refunded: number; n: number }[]>) : [],
    seeMoney ? (sql`select count(*)::int n from payments where amount_minor > 0 and fulfillment in ('unfulfilled','in_progress') and refund_state = 'none'` as unknown as Promise<{ n: number }[]>) : [],
    can(staff, "members.view") ? (sql`select count(distinct "userId")::int n from session where "updatedAt" > now() - make_interval(days => ${days})` as unknown as Promise<{ n: number }[]>) : [],
    sql`select title, path, published_at from posts where status = 'future' order by published_at limit 3` as unknown as Promise<{ title: string; path: string; published_at: string }[]>,
    sql`select title, path, starts_at from events where status = 'publish' and starts_at > now() order by starts_at limit 2` as unknown as Promise<{ title: string; path: string; starts_at: string }[]>,
    sql`select key, updated_at, extract(epoch from now() - updated_at)::int age from feed_cache` as unknown as Promise<{ key: string; updated_at: string; age: number }[]>,
    can(staff, "audit.view") || tab === "activity" ? (sql`select at, actor_label, action, object_type, object_id, reason from admin_audit
      where ${can(staff, "audit.view")} or actor_id = ${staff.id} order by at desc limit 15` as unknown as Promise<{ at: string; actor_label: string; action: string; object_type: string; object_id: string; reason: string }[]>) : [],
    tab === "team" && can(staff, "queue.assign") ? (sql`select coalesce(u.name, 'Unassigned') who, count(*)::int n from admin_work w left join "user" u on u.id = w.assignee_id group by 1 order by n desc` as unknown as Promise<{ who: string; n: number }[]>) : [],
  ]);

  const byCur = new Map<string, number>();
  for (const r of revenue) byCur.set(r.currency, (byCur.get(r.currency) ?? 0) + Number(r.gross) - Number(r.refunded));
  const net = [...byCur.entries()];
  const maxGross = Math.max(1, ...revenue.map((r) => Number(r.gross)));
  const unf = unfulfilled[0]?.n ?? 0;

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Command Center</h1>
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
          {seeQueue && <a className="btn-a" href="/manage/inbox/">Open Approval Inbox <Icon name="arrow" size={16} /></a>}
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
        {[["today", "Today"], ["mine", "My work"], ["team", "Team workload"], ["activity", "Activity"]].map(([k, l]) => (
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
              <div className="panel-h"><h2>{tab === "mine" ? "My work" : "Priority work queue"}</h2><a href={`/manage/inbox/${tab === "mine" ? "?tab=mine" : ""}`}>View all →</a></div>
              {queue.rows.length === 0 ? <div className="empty"><b>{tab === "mine" ? "Nothing is assigned to you." : "The queue is empty."}</b>New submissions, claims and flagged posts land here.</div> : (
                <div className="tbl-wrap"><table className="tbl">
                  <thead><tr><th>Item</th><th>Team</th><th>Due</th><th>Status</th><th></th></tr></thead>
                  <tbody>{queue.rows.slice(0, 6).map((r) => {
                    const d = dueLabel(r.due_at);
                    return (
                      <tr key={r.type + r.id}>
                        <td><span style={{ display: "flex", gap: 10 }}><span className="avatar sm" aria-hidden><Icon name={TYPE_ICON[r.type]!} size={14} /></span>
                          <span><a className="ttl" href={`/manage/inbox/?open=${r.type}:${r.id}`}>{r.title}</a><span className="sub">{QUEUE_TYPES[r.type].label} · {ago(r.received_at)}</span></span></span></td>
                        <td>{QUEUE_TYPES[r.type].team}</td>
                        <td className={d.tone === "bad" ? "t-bad" : d.tone === "warn" ? "t-warn" : "muted"}>{d.text}</td>
                        <td><span className={`pill ${r.escalated ? "bad" : r.state === "pending" || r.state === "open" || r.state === "draft" ? "warn" : ""}`}>{r.escalated ? "Escalated" : r.state.replace(/_/g, " ")}</span></td>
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
              <p className="muted small" style={{ marginTop: -8 }}>Gross, per currency · {RANGES[range].toLowerCase()} · never summed across currencies</p>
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
            <div className="panel-h"><h2>Publishing &amp; delivery</h2>{can(staff, "content.edit") && <a href="/manage/editorial/?tab=scheduled">Open calendar →</a>}</div>
            {scheduled.length + events.length === 0 ? <div className="empty"><b>Nothing scheduled.</b>Scheduled posts and upcoming events show here.</div> : (
              <ul className="list">
                {scheduled.map((p) => <li key={p.path}><span className="ico"><Icon name="file" /></span><span className="grow"><b dangerouslySetInnerHTML={{ __html: p.title }} /><span>Scheduled article</span></span><span className="pill warn">{day(p.published_at)}</span></li>)}
                {events.map((e) => <li key={e.path}><span className="ico"><Icon name="calendar" /></span><span className="grow"><b dangerouslySetInnerHTML={{ __html: e.title }} /><span>Upcoming event</span></span><span className="pill">{day(e.starts_at)}</span></li>)}
              </ul>
            )}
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
        {can(staff, "content.edit") && <a className="btn-a ghost" href="/manage/stories/"><Icon name="file" size={18} /> Story submissions</a>}
        {can(staff, "community.moderate") && <a className="btn-a ghost" href="/manage/community/"><Icon name="shield" size={18} /> Moderate community</a>}
        {can(staff, "support.handle") && <a className="btn-a ghost" href="/manage/support/"><Icon name="headset" size={18} /> Open support</a>}
      </section>
    </>
  );
}
