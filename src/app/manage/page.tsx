import type { Metadata } from "next";
import { Suspense } from "react";
import { requireCap, can, type Staff } from "@/lib/admin/permissions";
import { QUEUE_TYPES, type QueueType } from "@/lib/admin/queue";
import { money, initials } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { ZONES, zonedLabel, zonedDay } from "@/lib/admin/tz";
import { Flash } from "@/lib/admin/work";
import { Icon } from "@/components/admin/Icon";
import {
  PRESETS, periodFrom, periodParams, reportingZone, summary, board, schedule, attention, marketplace, supportSummary, REVENUE_DEFINITION,
  type Period, type BoardCard, type Check,
} from "@/lib/admin/dashboard";

export const metadata: Metadata = { title: "Dashboard" };
type SP = Record<string, string | undefined>;
const BASE = "/manage/";

export default async function Dashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("portal.view", BASE);
  const sp = await searchParams;
  const p = periodFrom(sp, await reportingZone());
  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const here = link(BASE, sp);
  const refreshed = new Date();
  const create: [string, string, string][] = [
    ...(can(staff, "content.edit") ? [["/manage/content/?new=1", "Article", "file"]] as [string, string, string][] : []),
    ...(can(staff, "directory.manage") ? [["/manage/directory/?new=listing", "Directory listing", "book"]] as [string, string, string][] : []),
    ...(can(staff, "jobs.edit") ? [["/manage/jobs/?new=job", "Job", "briefcase"]] as [string, string, string][] : []),
  ];
  const showBoard = (can(staff, "queue.review") && types.length > 0) || can(staff, "support.handle") || can(staff, "comms.manage");

  return (
    <>
      <div className="adm-head dash-head">
        <div>
          <h1>Dashboard</h1>
          <p>Your daily operations, at a glance.</p>
          <span className="meta">{p.label} · {p.tz.replace("_", " ")} · refreshed {zonedLabel(refreshed, p.tz)} · <a href={here}>Refresh</a></span>
        </div>
        <div className="actions">
          <form method="get" className="dash-range" aria-label="Reporting period" data-auto>
            {sp.work && <input type="hidden" name="work" value={sp.work} />}
            <select name="p" defaultValue={p.preset} aria-label="Date range">
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input type="date" name="from" defaultValue={p.from} aria-label="From (custom range)" max={zonedDay(refreshed, p.tz)} />
            <input type="date" name="to" defaultValue={p.to} aria-label="To (custom range)" max={zonedDay(refreshed, p.tz)} />
            <select name="tz" defaultValue={p.tz} aria-label="Reporting time zone">
              {ZONES.map((z) => <option key={z} value={z}>{z.replace("_", " ")}</option>)}
            </select>
            <button className="btn-a ghost">Apply</button>
          </form>
          {create.length > 0 && (
            <details className="menu">
              <summary className="btn-a">Create new <Icon name="plus" size={18} /></summary>
              <div className="menu-pop right">{create.map(([href, label, ic]) => <a key={href} href={href}><Icon name={ic} size={16} /> {label}</a>)}
                <p className="small muted" style={{ marginTop: 6 }}>Events, campaigns and support tickets can&apos;t be created from the admin yet.</p></div>
            </details>
          )}
        </div>
      </div>
      {sp.denied && <div className="flash err" role="alert">You don&apos;t have permission for that workspace ({sp.denied}). Ask an owner to add the right role in Settings.</div>}
      <Flash ok={sp.ok} err={sp.err} />

      <Suspense fallback={<div className="dash-top"><div className="panel wload">Loading key figures…</div></div>}>
        <Widget name="Key figures" retry={here}>{() => Summary({ staff, p, types })}</Widget>
      </Suspense>

      <div className="dash-mid">
        {showBoard ? (
          <Suspense fallback={<section className="panel wload">Loading priorities…</section>}>
            <Widget name="Today's priorities" retry={here}>{() => Priorities({ staff, types, sp, p })}</Widget>
          </Suspense>
        ) : <section className="panel"><h2>Today&apos;s priorities</h2><div className="empty"><b>No work queues in your role.</b>Your role doesn&apos;t include a review or case queue. An owner can change roles in Settings.</div></section>}
        <div className="dash-side">
          {can(staff, "content.edit") && (
            <Suspense fallback={<section className="panel wload">Loading schedule…</section>}>
              <Widget name="Publishing schedule" retry={here}>{() => Schedule({ tz: p.tz })}</Widget>
            </Suspense>
          )}
          <Suspense fallback={<section className="panel wload">Running checks…</section>}>
            <Widget name="Platform attention" retry={here}>{() => Attention({ staff, tz: p.tz })}</Widget>
          </Suspense>
        </div>
      </div>

      <div className="dash-low">
        {(can(staff, "directory.manage") || can(staff, "jobs.view")) && (
          <Suspense fallback={<section className="panel wload">Loading marketplace…</section>}>
            <Widget name="Marketplace overview" retry={here}>{() => Marketplace({ staff })}</Widget>
          </Suspense>
        )}
        {(can(staff, "support.handle") || can(staff, "community.moderate")) && (
          <Suspense fallback={<section className="panel wload">Loading support…</section>}>
            <Widget name="Support & community" retry={here}>{() => SupportCommunity({ staff })}</Widget>
          </Suspense>
        )}
      </div>

      <section className="dash-quick" aria-label="Quick actions">
        {can(staff, "content.edit") && <a className="btn-a ghost" href="/manage/content/?new=1"><Icon name="pencil" size={18} /> Create article</a>}
        {can(staff, "directory.manage") && <a className="btn-a ghost" href="/manage/directory/?new=listing"><Icon name="plus" size={18} /> Add listing</a>}
        {can(staff, "queue.review") && types.length > 0 && <a className="btn-a ghost" href="/manage/inbox/"><Icon name="layers" size={18} /> Review submissions</a>}
        <span className="small muted">Live data · nothing on this page is sample data</span>
      </section>
    </>
  );
}

/** Renders one widget; if its data fails to load, only this widget shows an error with a retry link. */
async function Widget({ name, retry, children }: { name: string; retry: string; children: () => Promise<React.ReactNode> }) {
  try {
    return <>{await children()}</>;
  } catch (e) {
    console.error(`[dashboard] ${name} failed`, e instanceof Error ? e.message : e);
    return (
      <section className="panel wfail" role="status">
        <h2>{name}</h2>
        <div className="empty"><b>This section couldn&apos;t load.</b>The rest of the dashboard is unaffected. <a href={retry}>Try again</a></div>
      </section>
    );
  }
}

async function Summary({ staff, p, types }: { staff: Staff; p: Period; types: QueueType[] }) {
  const s = await summary(staff, p, types);
  const rp = periodParams(p);
  const fin = link("/manage/finance/", {}, rp);
  const seen = p.preset === "7d" ? "7" : p.preset === "30d" ? "30" : undefined;
  return (
    <section className="dash-top" aria-label="Key figures">
      {s.rev ? (
        <div className="rev">
          <span className="ico"><Icon name="coin" size={40} /></span>
          <div>
            <h2>Net platform revenue</h2>
            {s.rev.length === 0 ? <div className="amt">{money(0)}<small>USD</small></div>
              : s.rev.length === 1 ? <div className="amt">{money(s.rev[0]!.net, s.rev[0]!.currency)}<small>{s.rev[0]!.currency.toUpperCase()}</small></div>
              : <ul aria-label="Net platform revenue by currency">{s.rev.map((r) => <li key={r.currency}>{money(r.net, r.currency)} {r.currency.toUpperCase()}</li>)}</ul>}
            <p>After refunds · {p.label}{s.rev.length > 1 ? " · currencies are shown separately (no reporting currency is set)" : ""}</p>
            {s.rev.some((r) => r.marketplace_gross > 0) && <p>Excludes {s.rev.filter((r) => r.marketplace_gross > 0).map((r) => money(r.marketplace_gross, r.currency)).join(" + ")} of gig and ticket sales (seller and organizer funds)</p>}
            <p style={{ marginTop: 6 }}><a href={fin} title={REVENUE_DEFINITION}>View report →</a></p>
          </div>
        </div>
      ) : null}
      {s.active !== null && (
        <a className="mcard" href={link("/manage/members/", {}, { seen, sort: "seen" })}>
          <Icon name="users" size={28} />
          <span className="v">{s.active.toLocaleString("en-US")}</span><span className="l">Active members</span>
          <span className="s clamp1" title={`Distinct members signed in on the new site · ${p.label}`}>Signed in on the new site · {p.label}</span>
        </a>
      )}
      {s.approvals && (
        <a className="mcard" href="/manage/inbox/">
          <Icon name="check" size={28} />
          <span className="v">{s.approvals.open}</span><span className="l">Pending approvals</span>
          <span className="s clamp1" title="Current backlog across the Approval Inbox">{s.approvals.overdue} overdue · {s.approvals.mine} assigned to you</span>
        </a>
      )}
      {s.delivery && (
        <a className="mcard" href="/manage/finance/?tab=unfulfilled">
          <Icon name="box" size={28} />
          <span className="v">{s.delivery.payments + s.delivery.orders}</span><span className="l">Paid, awaiting delivery</span>
          <span className="s clamp1" title={`Current: paid orders not yet delivered (${s.delivery.payments} payments, ${s.delivery.orders} promotion orders). Refunded orders excluded.`}>{s.delivery.payments} payments · {s.delivery.orders} promotion orders</span>
        </a>
      )}
    </section>
  );
}

const COLS: [BoardCard["column"], string, string][] = [["review", "Needs review", "alert"], ["progress", "In progress", "refresh"], ["overdue", "Overdue", "clock"]];

function dueText(c: BoardCard) {
  if (!c.due) return { text: "No due date", tone: "muted" };
  const ms = Date.parse(c.due) - Date.now();
  const unit = c.dueKind === "commitment" ? "business-day commitment" : "due";
  if (ms < 0) {
    const h = Math.round(-ms / 3600000);
    return { text: h < 24 ? `${h || 1} h overdue` : `${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? "" : "s"} overdue`, tone: "bad", title: unit };
  }
  const h = Math.round(ms / 3600000);
  return { text: h < 24 ? `Due in ${h || 1} h` : `Due in ${Math.round(h / 24)} days`, tone: h < 24 ? "warn" : "", title: unit };
}

async function Priorities({ staff, types, sp, p }: { staff: Staff; types: QueueType[]; sp: SP; p: Period }) {
  // My work by default; when nothing is assigned to this person, show all teams so the board isn't empty.
  let mine = sp.work !== "all";
  let b = await board(staff, types, mine);
  const fellBack = mine && !sp.work && COLS.every(([k]) => b.columns[k].total === 0);
  if (fellBack) { mine = false; b = await board(staff, types, false); }
  const keep = { ...periodParams(p), work: sp.work };
  const firstWithWork = COLS.find(([k]) => b.columns[k].total > 0)?.[0] ?? "review";
  const col = sp.col && ["review", "progress", "overdue"].includes(sp.col) ? sp.col : b.columns.overdue.total ? "overdue" : firstWithWork;
  return (
    <section className="panel" aria-labelledby="prio-h">
      <div className="panel-h"><h2 id="prio-h">Today&apos;s priorities</h2><a href={mine ? "/manage/inbox/?tab=mine" : "/manage/inbox/"}>View all work →</a></div>
      <nav className="seg" aria-label="Whose work" style={{ marginLeft: 0, marginBottom: 12 }}>
        <a href={link(BASE, keep, { work: undefined, col: undefined })} aria-current={mine ? "page" : undefined}>My work</a>
        <a href={link(BASE, keep, { work: "all", col: undefined })} aria-current={!mine ? "page" : undefined}>All teams</a>
      </nav>
      {fellBack && <p className="small muted" style={{ margin: "-4px 0 10px" }}>Nothing is assigned to you, so this shows all teams.</p>}
      <nav className="seg colpick" aria-label="Board column">
        {COLS.map(([k, l]) => <a key={k} href={link(BASE, keep, { col: k })} aria-current={col === k ? "page" : undefined}>{l} ({b.columns[k].total})</a>)}
      </nav>
      <div className="board" data-col={col}>
        {COLS.map(([k, l, ic]) => {
          const c = b.columns[k];
          return (
            <div key={k} className={`bcol ${k}`} role="region" aria-label={`${l}, ${c.total}`}>
              <h3><Icon name={ic} size={18} /> {l} ({c.total})</h3>
              {c.cards.length === 0 ? <p className="none">{k === "overdue" ? "Nothing is overdue." : k === "progress" ? (mine ? "Nothing assigned to you is in progress." : "Nothing is in progress.") : mine ? "Nothing assigned to you is waiting for review." : "Nothing is waiting for review."}</p>
                : c.cards.slice(0, 2).map((x) => {
                  const d = dueText(x);
                  return (
                    <a key={x.key} className="bcard" href={x.href}>
                      <b className="clamp1" title={x.title}>{x.title}</b>
                      <span className="src"><Icon name="layers" size={14} /><span className="clamp1" title={`${x.source} · ${x.ref} · ${x.status}`}>{x.source} · {x.status}</span><span className={`pill ${d.tone}`} title={d.title}>{d.text}</span></span>
                      <span className="row">
                        {x.assignee ? <><span className="avatar sm" aria-hidden="true">{initials(x.assignee)}</span> {x.assignee}</> : <span className="muted">Unassigned</span>}
                        <span className="go" aria-hidden="true">→</span>
                      </span>
                    </a>
                  );
                })}
              {c.total > Math.min(2, c.cards.length) && <a className="more" href={k === "overdue" ? "/manage/inbox/?tab=overdue" : mine ? "/manage/inbox/?tab=mine" : "/manage/inbox/"}>{c.total - Math.min(2, c.cards.length)} more →</a>}
            </div>
          );
        })}
      </div>
      <details className="note" style={{ marginTop: 10 }}><summary><span className="info-tip" aria-hidden="true">i</span> Where this work comes from</summary>
        <p className="small muted" style={{ margin: 0 }}>From: {b.sources.join(", ")}. Not yet included: {b.missing.join("; ")}. Cards open the source record; decisions are made there, so the board can&apos;t skip a review step. Business-day commitments follow the deadlines set in Settings.</p></details>
    </section>
  );
}

const STATE: Record<string, [string, string]> = { scheduled: ["Scheduled", "ok"], ready: ["Ready", ""], review: ["In review", "warn"], draft: ["Planned draft", "muted"] };

async function Schedule({ tz }: { tz: string }) {
  const items = await schedule(tz);
  const today = zonedDay(new Date(), tz);
  const tomorrow = zonedDay(new Date(Date.now() + 86400000), tz);
  const dayName = (at: string) => { const d = zonedDay(at, tz); return d === today ? "Today" : d === tomorrow ? "Tomorrow" : null; };
  const time = (at: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(at));
  return (
    <section className="panel" aria-labelledby="pub-h">
      <div className="panel-h"><h2 id="pub-h">Publishing schedule</h2><a href="/manage/content/?view=calendar">View calendar →</a></div>
      {items.length === 0 ? <div className="empty"><b>Nothing is planned from today.</b>Scheduled articles and dated drafts appear here.</div> : (
        <ul className="tl">{items.map((i) => {
          const [l, tone] = STATE[i.state]!;
          return (
            <li key={i.key} className={i.state}>
              <span><b>{dayName(i.at) ? `${dayName(i.at)} ${time(i.at)}` : zonedLabel(i.at, tz)}</b><a href={i.href} dangerouslySetInnerHTML={{ __html: i.title }} /><span> · {i.kind}{i.owner ? ` · ${i.owner}` : ""}</span></span>
              <span className={`pill ${tone}`}>{l}</span>
            </li>
          );
        })}</ul>
      )}
      <p className="small muted" style={{ margin: "8px 0 0" }} title="Only confirmed publications are marked Scheduled. Campaigns and newsletters aren't scheduled from the new app yet.">Times in {tz.replace("_", " ")}</p>
    </section>
  );
}

const CHECK: Record<Check["status"], [string, string, string]> = { failing: ["Failing", "bad", "alert"], attention: ["Needs attention", "warn", "alert"], not_connected: ["Not connected", "muted", "link"], unknown: ["Unknown", "muted", "clock"], healthy: ["Healthy", "ok", "check"] };

async function Attention({ staff, tz }: { staff: Staff; tz: string }) {
  const checks = await attention(staff);
  const shown = checks.slice(0, 4);
  return (
    <section className="panel" aria-labelledby="att-h">
      <div className="panel-h"><h2 id="att-h">Platform attention</h2>{can(staff, "settings.system") && <a href="/manage/settings/?tab=health">System health →</a>}</div>
      <ul className="attn">{shown.map((c) => {
        const [l, tone, ic] = CHECK[c.status];
        return (
          <li key={c.key}><Icon name={ic} size={18} />
            <span><a href={c.href}><b>{c.system}</b></a><span className="clamp1" title={`${c.condition} · ${c.team} · checked ${zonedLabel(c.checked, tz)}`}>{c.condition}</span></span>
            <span className={`pill ${tone}`}>{l}</span></li>
        );
      })}</ul>
      {checks.length > shown.length && <p className="small muted" style={{ margin: "6px 0 0" }}>{checks.length - shown.length} more checks in System health.</p>}
    </section>
  );
}

async function Marketplace({ staff }: { staff: Staff }) {
  const m = await marketplace(staff);
  const listings = m.businesses === null ? null : (m.businesses ?? 0) + (m.churches ?? 0) + (m.mosques ?? 0);
  return (
    <section className="panel" aria-labelledby="mk-h">
      <div className="panel-h"><h2 id="mk-h">Marketplace overview</h2><span className="small muted" style={{ marginLeft: "auto" }}>Current snapshot</span></div>
      <div className="figs">
        {listings !== null && <a href="/manage/directory/"><Icon name="book" size={22} /><span><span className="v">{listings.toLocaleString("en-US")}</span><span className="l">Published listings</span><span className="s clamp1">{m.businesses} businesses · {m.churches} churches · {m.mosques} mosques</span></span></a>}
        {m.jobs !== null && <a href="/manage/jobs/?pub=live"><Icon name="briefcase" size={22} /><span><span className="v">{m.jobs}</span><span className="l">Active jobs</span><span className="s clamp1">Live and not expired</span></span></a>}
        {m.bookings && <a href="/manage/m/gigs/"><Icon name="calendar-check" size={22} /><span><span className="v">—</span><span className="l">Open bookings</span><span className="s clamp1">Not connected: bookings still run on WordPress</span></span></a>}
        {m.events !== null && <a href="/manage/events/"><Icon name="calendar" size={22} /><span><span className="v">{m.events}</span><span className="l">Upcoming events</span><span className="s clamp1">Published, starting from now</span></span></a>}
      </div>
    </section>
  );
}

async function SupportCommunity({ staff }: { staff: Staff }) {
  const s = await supportSummary(staff);
  return (
    <section className="panel" aria-labelledby="sc-h">
      <div className="panel-h"><h2 id="sc-h">Support &amp; community</h2><span className="small muted" style={{ marginLeft: "auto" }}>Current</span></div>
      <div className="figs">
        {s.tickets !== null && <a href="/manage/support/"><Icon name="headset" size={22} /><span><span className="v">{s.tickets}</span><span className="l">Open tickets</span><span className="s clamp1">{s.tickets_overdue ? `${s.tickets_overdue} past commitment` : "None past commitment"}</span></span></a>}
        {s.reports !== null && <a href="/manage/community/?tab=reports"><Icon name="chat" size={22} /><span><span className="v">{s.reports}</span><span className="l">Reports to review</span><span className="s clamp1">{s.reports_old ? `${s.reports_old} older than 48 h` : "None older than 48 h"}</span></span></a>}
        {s.appeals !== null && <a href="/manage/community/?tab=appeals"><Icon name="shield" size={22} /><span><span className="v">{s.appeals}</span><span className="l">Open appeals</span><span className="s clamp1">Counted apart from reports</span></span></a>}
      </div>
    </section>
  );
}
