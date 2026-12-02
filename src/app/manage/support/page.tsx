import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, staffUsers, can } from "@/lib/admin/permissions";
import { ago, when, maskEmail } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { setStatus, bulkSpam, assignCase, caseNote } from "./actions";

export const metadata: Metadata = { title: "Support & Disputes" };
type SP = { tab?: string; q?: string; page?: string; open?: string; ok?: string; err?: string };
const PER = 25;
// Sales pitches make up most contact-form traffic; flag them so staff can clear them in bulk.
const PITCH = /\b(seo|backlinks?|rankings?|web ?design|video|proposal|marketing services|traffic|guest post)\b/i;

export default async function Support({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("support.handle", "/manage/support/");
  const sp = await searchParams;
  const tab = ["inbox", "waiting", "resolved", "spam", "ops", "bookings", "disputes", "help"].includes(sp.tab ?? "") ? sp.tab! : "inbox";
  const q = (sp.q ?? "").slice(0, 80);
  const like = `%${q}%`;
  const page = pageNum(sp.page);
  const here = link("/manage/support/", sp);
  const counts = Object.fromEntries(((await sql`select status, count(*)::int n from support_messages group by status`) as { status: string; n: number }[]).map((r) => [r.status, r.n]));
  const statusFor: Record<string, string[]> = { inbox: ["new", "open"], waiting: ["waiting"], resolved: ["resolved"], spam: ["spam"] };
  const rows = statusFor[tab] ? ((await sql`select m.id, m.name, m.email, m.topic, m.subject, m.body, m.received_at, m.status, a.name assignee
      from support_messages m left join admin_work w on w.object_type = 'support' and w.object_id = m.id::text left join "user" a on a.id = w.assignee_id
      where m.status = any(${statusFor[tab]}) and (${q} = '' or m.subject ilike ${like} or m.body ilike ${like} or m.name ilike ${like})
      order by m.received_at desc limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; name: string; email: string; topic: string; subject: string; body: string; received_at: string; status: string; assignee: string | null }[]) : [];
  const openId = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;

  return (
    <>
      <div className="adm-head"><div><h1>Support &amp; Disputes</h1><p>Contact-form messages and the operations history carried over from WordPress.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="banner"><Icon name="mail" /> Replies are drafted and logged here, but email isn&apos;t connected on the new site yet. Send them from the support mailbox for now.</div>
      <div className={openId ? "split" : ""}>
        <section className="panel">
          <nav className="tabs">{[["inbox", "Inbox", (counts.new ?? 0) + (counts.open ?? 0)], ["waiting", "Waiting", counts.waiting], ["resolved", "Resolved", 0], ["spam", "Spam", 0], ["ops", "Operations log", 0], ["bookings", "Bookings", 0], ["disputes", "Payment disputes", 0], ["help", "Help articles", 0]].map(([k, l, n]) => (
            <a key={String(k)} href={link("/manage/support/", {}, { tab: String(k) })} aria-current={tab === k ? "page" : undefined}>{l}{n ? <b>{n}</b> : null}</a>))}</nav>
          {statusFor[tab] ? (
            <>
              <form className="filters" method="get"><input type="hidden" name="tab" value={tab} /><input type="search" name="q" defaultValue={q} placeholder="Search subject, message or name" aria-label="Search cases" /><button className="btn-a ghost">Search</button></form>
              {rows.length === 0 ? <div className="empty"><b>No messages here.</b>Messages from the contact form arrive in the Inbox.</div> : (
                <form action={bulkSpam}>
                  <input type="hidden" name="return" value={here} />
                  <div className="tbl-wrap"><table className="tbl"><thead><tr><th><span className="sr-only">Select</span></th><th>Case</th><th>Topic</th><th>Owner</th><th>Received</th></tr></thead>
                    <tbody>{rows.slice(0, PER).map((m) => (
                      <tr key={m.id} className={openId === String(m.id) ? "sel" : undefined}>
                        <td><input type="checkbox" name="ids" value={m.id} aria-label={`Select case ${m.id}`} /></td>
                        <td><a className="ttl" href={link("/manage/support/", sp, { open: String(m.id) })}>{m.subject}</a><span className="sub">#{m.id} · {m.name}{PITCH.test(m.body) && m.status !== "spam" ? " · looks like a sales pitch" : ""}</span></td>
                        <td>{m.topic || "—"}</td>
                        <td>{m.assignee ?? <span className="muted">Unassigned</span>}</td>
                        <td>{ago(m.received_at)}</td>
                      </tr>
                    ))}</tbody></table></div>
                  {tab !== "spam" && <div className="row-actions"><button className="btn-a ghost sm">Move selected to spam</button><span className="muted small">Only rows ticked on this page are affected.</span></div>}
                </form>
              )}
              <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/support/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/support/", sp, { page: String(page + 1) })}>Next</a>}</div>
            </>
          ) : tab === "ops" ? <OpsLog /> : (
            <div className="empty"><b>{tab === "bookings" ? "Booking support" : tab === "disputes" ? "Payment disputes" : "Help articles"} isn&apos;t on the new site yet.</b>
              {tab === "bookings" ? "Gig and artist bookings still run on WordPress. Their exceptions will route here when bookings move." : tab === "disputes" ? "Stripe disputes need a Stripe webhook on the new app. Until then they're handled in the Stripe dashboard." : "Help content will be managed with the editorial tools."}</div>
          )}
        </section>
        {openId && <CasePanel id={openId} close={link("/manage/support/", sp, { open: undefined })} here={here} pii={can(staff, "members.pii")} assignOthers={can(staff, "queue.assign")} />}
      </div>
    </>
  );
}

async function CasePanel({ id, close, here, pii, assignOthers }: { id: string; close: string; here: string; pii: boolean; assignOthers: boolean }) {
  const [m] = (await sql`select m.*, w.assignee_id, coalesce(w.version, 0) version, u.id member_id from support_messages m
    left join admin_work w on w.object_type = 'support' and w.object_id = m.id::text left join "user" u on lower(u.email) = lower(m.email) where m.id = ${id}`) as Record<string, string | number | null>[];
  if (!m) return <aside className="panel drawer"><p>Case not found.</p></aside>;
  const people = assignOthers ? await staffUsers() : [];
  const H = () => <><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} /></>;
  return (
    <aside className="panel drawer" aria-label="Case">
      <div className="drawer-h"><div><div className="muted small">Case #{id} · {String(m.topic || "General")}</div><h2>{String(m.subject)}</h2>
        <div className="muted small">{String(m.name)} · {pii ? String(m.email) : maskEmail(String(m.email))} · {when(String(m.received_at))}</div></div>
        <div className="x"><a href={close} aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <div className="states"><span className="pill warn">{String(m.status)}</span>{m.member_id ? <a className="pill" href={`/manage/members/?open=${m.member_id}`}>Member account</a> : <span className="pill muted">Not a member</span>}</div>
      <div className="quote">{String(m.body)}</div>
      <form action={setStatus} className="row-actions"><H />
        {["open", "waiting", "resolved", "spam"].filter((s) => s !== m.status).map((s) => <button key={s} className={`btn-a ${s === "resolved" ? "" : "ghost"} sm`} name="status" value={s}>{s === "open" ? "Reopen / open" : s[0]!.toUpperCase() + s.slice(1)}</button>)}
      </form>
      <hr className="sep" />
      <form action={assignCase} className="filters"><H /><input type="hidden" name="version" value={String(m.version)} />
        {people.length ? <select name="assignee" defaultValue={String(m.assignee_id ?? "")} aria-label="Owner"><option value="">Unassigned</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select> : <input type="hidden" name="assignee" value="me" />}
        <button className="btn-a ghost sm">{people.length ? "Save owner" : "Assign to me"}</button></form>
      <form action={caseNote}><H />
        <div className="field"><label htmlFor="body">Reply or internal note</label><textarea id="body" name="body" required maxLength={5000} /></div>
        <div className="row-actions"><button className="btn-a" name="kind" value="reply">Save reply draft</button><button className="btn-a ghost" name="kind" value="note">Add internal note</button></div>
        <p className="muted small">Customer replies and internal notes are stored separately; notes never go to the customer.</p>
      </form>
      <h3 style={{ marginTop: 14 }}>Activity</h3>
      <RecordTimeline type="support" id={id} extra={[{ at: String(m.received_at), text: "Message received from the contact form" }]} />
    </aside>
  );
}

async function OpsLog() {
  const rows = (await sql`select o.id, o.wp_id, o.source, o.source_id, o.status, o.updated_at, o.history, u.name assignee from ops_cases o left join "user" u on u.id = o.assignee_id order by o.updated_at desc limit 100`) as { id: number; wp_id: number; source: string; source_id: string; status: string; updated_at: string; history: { t: number; u: number; m: string; sys?: number }[]; assignee: string | null }[];
  return (
    <>
      <p className="muted small">The case queue WordPress&apos;s Command Centre kept (forms, payments, claims). Read-only history; new work happens in the Approval Inbox and Support.</p>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Case</th><th>Latest note</th><th>Status</th><th>Updated</th></tr></thead>
        <tbody>{rows.map((o) => {
          const last = [...(o.history ?? [])].reverse().find((h) => !h.sys);
          return <tr key={o.id}><td><b>WP-{o.wp_id}</b><span className="sub">{o.source} #{o.source_id}{o.assignee ? ` · ${o.assignee}` : ""}</span></td><td className="small">{last?.m ?? "—"}</td><td><span className="pill muted">{o.status.replace(/_/g, " ")}</span></td><td>{ago(o.updated_at)}</td></tr>;
        })}</tbody></table></div>
    </>
  );
}

