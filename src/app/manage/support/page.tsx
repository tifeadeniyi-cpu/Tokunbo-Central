import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { requireCap, staffUsers, can, type Staff } from "@/lib/admin/permissions";
import { ago, when, maskEmail, day } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { InsertText } from "@/components/admin/Enhance";
import { RecordTimeline } from "@/components/admin/Timeline";
import { OUTBOX_LABEL, sendingBlocker } from "@/lib/admin/outbox";
import { setStatus, bulkSpam, assignCase, caseNote, sendReply, saveCaseDraft, resolveCase, saveSavedReply, deleteSavedReply, saveHelpArticle } from "./actions";

export const metadata: Metadata = { title: "Support" };
type SP = { tab?: string; q?: string; topic?: string; status?: string; owner?: string; from?: string; to?: string; page?: string; open?: string; mode?: string; edit?: string; ok?: string; err?: string };
const BASE = "/manage/support/";
const PER = 25;
// Sales pitches make up most contact-form traffic; flag them so staff can clear them in bulk.
const PITCH = /\b(seo|backlinks?|rankings?|web ?design|video|proposal|marketing services|traffic|guest post)\b/i;
const TABS: [string, string][] = [["open", "All open"], ["mine", "My tickets"], ["unassigned", "Unassigned"], ["resolved", "Resolved"], ["spam", "Spam"], ["delivery", "Delivery"], ["replies", "Saved replies"], ["help", "Help articles"], ["ops", "Operations log"]];
const ST_LABEL: Record<string, [string, string]> = { new: ["New", "warn"], open: ["Awaiting reply", "warn"], waiting: ["Waiting on customer", ""], resolved: ["Resolved", "ok"], spam: ["Spam", "muted"] };
// Due when the support commitment is switched on in Settings; counted in business days from the customer's last message.
const DUE = sql`case when s.active and m.status in ('new','open') then admin_due(coalesce(m.last_activity_at, m.received_at), s.hours) end`;

export default async function Support({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("support.handle", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "open";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const page = pageNum(sp.page);
  const here = link(BASE, sp);
  const [k] = (await sql`select count(*) filter (where m.status in ('new','open','waiting'))::int open, count(*) filter (where m.status in ('new','open'))::int awaiting,
      count(*) filter (where s.active and m.status in ('new','open') and admin_due(coalesce(m.last_activity_at, m.received_at), s.hours) < now())::int overdue,
      count(*) filter (where m.status = 'resolved' and m.resolved_at > date_trunc('week', now()))::int resolved_week, bool_or(s.active) sla_on, max(s.hours) sla_hours
    from support_messages m left join admin_sla s on s.type = 'support'`) as { open: number; awaiting: number; overdue: number; resolved_week: number; sla_on: boolean | null; sla_hours: number | null }[];
  const list = ["open", "mine", "unassigned", "resolved", "spam"].includes(tab);
  const topics = list ? (await sql`select topic, count(*)::int n from support_messages where topic <> '' group by topic order by n desc limit 20`) as { topic: string; n: number }[] : [];
  const people = await staffUsers();
  const status = ["new", "open", "waiting"].includes(sp.status ?? "") ? sp.status! : "";
  const statuses = tab === "resolved" ? ["resolved"] : tab === "spam" ? ["spam"] : status ? [status] : ["new", "open", "waiting"];
  const owner = tab === "mine" ? staff.id : tab === "unassigned" ? "none" : (sp.owner ?? "");
  const rows = list ? (await sql`select m.id, m.name, m.email, m.topic, m.subject, m.body, m.received_at, m.status, m.last_activity_at, a.name assignee, ${DUE} due,
        (select count(*)::int from support_replies r where r.message_id = m.id and r.kind = 'reply') replies, count(*) over()::int total
      from support_messages m left join admin_work w on w.object_type = 'support' and w.object_id = m.id::text left join "user" a on a.id = w.assignee_id left join admin_sla s on s.type = 'support'
      where m.status = any(${statuses}) and (${q} = '' or m.subject ilike ${like} or m.body ilike ${like} or m.name ilike ${like} or m.email ilike ${like})
        and (${sp.topic ?? ""} = '' or m.topic = ${sp.topic ?? ""})
        and (${owner} = '' or (${owner} = 'none' and w.assignee_id is null) or w.assignee_id = ${owner})
        and (${sp.from ?? ""} = '' or m.received_at >= ${sp.from || "1970-01-01"}::date) and (${sp.to ?? ""} = '' or m.received_at < ${sp.to || "2999-01-01"}::date + 1)
      order by ${tab === "resolved" ? sql`m.resolved_at desc nulls last` : sql`(${DUE}) asc nulls last, coalesce(m.last_activity_at, m.received_at) desc`}
      limit ${PER} offset ${(page - 1) * PER}`) as { id: number; name: string; email: string; topic: string; subject: string; body: string; received_at: string; status: string; last_activity_at: string | null; assignee: string | null; due: string | null; replies: number; total: number }[] : [];
  const total = rows[0]?.total ?? 0;
  const openId = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const blocker = sendingBlocker();

  return (
    <>
      <div className="adm-head"><div><h1>Support</h1><p>Messages from members and visitors, with replies, internal notes and delivery results kept apart.</p></div>
        <div className="actions"><a className="btn-a ghost" href={link(BASE, {}, { tab: "replies" })}>Saved replies</a><a className="btn-a ghost" href={link(BASE, {}, { tab: "help" })}>Help articles</a></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      {blocker && <div className="banner"><Icon name="mail" /> {blocker} Replies are recorded on the case with the reason, so nothing is lost; send urgent ones from the support mailbox.</div>}
      <section className="grid g4">
        <a className="panel kpi" href={BASE}><span className="ico"><Icon name="headset" /></span><span><span className="lbl">Open</span><span className="val">{k!.open}</span><span className="sub">New, awaiting reply or waiting on customer</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { status: "open" })}><span className="ico"><Icon name="chat" /></span><span><span className="lbl">Awaiting reply</span><span className="val">{k!.awaiting}</span><span className="sub">Customer is waiting on us</span></span></a>
        <a className="panel kpi" href={BASE}><span className="ico"><Icon name="clock" /></span><span><span className="lbl">Overdue</span><span className="val">{k!.sla_on ? k!.overdue : "—"}</span><span className="sub">{k!.sla_on ? `Past the ${k!.sla_hours}-hour commitment` : "Response commitment is off (Settings)"}</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "resolved" })}><span className="ico"><Icon name="check" /></span><span><span className="lbl">Resolved this week</span><span className="val">{k!.resolved_week}</span><span className="sub">Since Monday</span></span></a>
      </section>
      <div className={openId && list ? "split" : ""}>
        <section className="panel" data-autoopen>
          <nav className="tabs">{TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "open" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}</a>)}</nav>
          {list ? (
            <>
              <form className="filters" method="get">{tab !== "open" && <input type="hidden" name="tab" value={tab} />}
                <input type="search" name="q" defaultValue={q} placeholder="Search subject, message, name or email" aria-label="Search cases" />
                <select name="topic" defaultValue={sp.topic ?? ""} aria-label="Topic"><option value="">Any topic</option>{topics.map((t) => <option key={t.topic} value={t.topic}>{t.topic} ({t.n})</option>)}</select>
                {!["resolved", "spam"].includes(tab) && <select name="status" defaultValue={status} aria-label="Status"><option value="">Any open status</option><option value="new">New</option><option value="open">Awaiting reply</option><option value="waiting">Waiting on customer</option></select>}
                {tab === "open" && <select name="owner" defaultValue={sp.owner ?? ""} aria-label="Owner"><option value="">Any owner</option><option value="none">Unassigned</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
                <label className="sr-only" htmlFor="sfrom">Received from</label><input id="sfrom" type="date" name="from" defaultValue={sp.from} />
                <label className="sr-only" htmlFor="sto">Received to</label><input id="sto" type="date" name="to" defaultValue={sp.to} />
                <button className="btn-a ghost">Apply</button>
              </form>
              {rows.length === 0 ? <div className="empty"><b>{q || sp.topic || status ? "No cases match." : tab === "mine" ? "Nothing assigned to you." : "No cases here."}</b>{tab === "open" ? "Messages from the contact form arrive here." : ""}</div> : (
                <form action={bulkSpam}>
                  <input type="hidden" name="return" value={here} />
                  <div className="tbl-wrap"><table className="tbl"><thead><tr><th><span className="sr-only">Select</span></th><th>Case</th><th>Status</th><th>Owner</th><th>Last activity</th></tr></thead>
                    <tbody>{rows.map((m) => {
                      const overdue = m.due && new Date(m.due) < new Date();
                      return (
                        <tr key={m.id} className={openId === String(m.id) ? "sel" : undefined}>
                          <td><input type="checkbox" name="ids" value={m.id} aria-label={`Select case ${m.id}`} /></td>
                          <td><a className="ttl" href={link(BASE, sp, { open: String(m.id) })}>{m.subject || "(no subject)"}</a><span className="sub">#{m.id} · {m.name}{m.topic ? ` · ${m.topic}` : ""}{PITCH.test(m.body) && m.status !== "spam" ? " · looks like a sales pitch" : ""}</span></td>
                          <td><span className={`pill ${ST_LABEL[m.status]![1]}`}>{ST_LABEL[m.status]![0]}</span>{overdue && <span className="pill bad" style={{ marginLeft: 4 }}>Overdue</span>}{m.replies > 0 && <span className="sub">{m.replies} repl{m.replies === 1 ? "y" : "ies"}</span>}</td>
                          <td>{m.assignee ?? <span className="muted">Unassigned</span>}</td>
                          <td className="small">{ago(m.last_activity_at ?? m.received_at)}{m.due && !overdue && <span className="sub">Due {when(m.due)}</span>}</td>
                        </tr>
                      );
                    })}</tbody></table></div>
                  {tab !== "spam" && <div className="row-actions"><button className="btn-a ghost sm" data-confirm="Move the ticked cases to spam?">Move selected to spam</button><span className="muted small">Only rows ticked on this page are affected; spam can be moved back.</span></div>}
                </form>
              )}
              <div className="pager"><span>Showing {total ? (page - 1) * PER + 1 : 0}–{Math.min(page * PER, total)} of {total}</span>{page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}{page * PER < total && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
            </>
          ) : tab === "ops" ? <OpsLog /> : tab === "delivery" ? <Delivery /> : tab === "replies" ? <SavedReplies sp={sp} here={here} /> : <HelpArticles sp={sp} here={here} />}
        </section>
        {openId && list && <CasePanel id={openId} sp={sp} staff={staff} close={link(BASE, sp, { open: undefined, mode: undefined })} here={here} people={can(staff, "queue.assign") ? people : []} />}
      </div>
    </>
  );
}

async function CasePanel({ id, sp, staff, close, here, people }: { id: string; sp: SP; staff: Staff; close: string; here: string; people: { id: string; name: string }[] }) {
  const [m] = (await sql`select m.*, w.assignee_id, coalesce(w.version, 0) version, a.name assignee, coalesce(m.user_id, u.id) member_id, ${DUE} due
    from support_messages m left join admin_work w on w.object_type = 'support' and w.object_id = m.id::text left join "user" a on a.id = w.assignee_id
    left join "user" u on lower(u.email) = lower(m.email) left join admin_sla s on s.type = 'support' where m.id = ${id}`) as Record<string, string | number | null>[];
  if (!m) return <aside className="panel drawer"><div className="empty"><b>Case not found.</b><a href={close}>Close</a></div></aside>;
  const pii = can(staff, "members.pii");
  const [thread, draft, saved, articles, linked] = await Promise.all([
    sql`select r.id, r.kind, r.body, r.created_at, u.name author, o.status delivery, o.status_note from support_replies r left join "user" u on u.id = r.author_id left join admin_messages o on o.id = r.outbox_id where r.message_id = ${id} order by r.created_at` as unknown as Promise<{ id: number; kind: string; body: string; created_at: string; author: string | null; delivery: keyof typeof OUTBOX_LABEL | null; status_note: string | null }[]>,
    sql`select kind, body, updated_at from support_drafts where message_id = ${id} and user_id = ${staff.id}` as unknown as Promise<{ kind: string; body: string; updated_at: string }[]>,
    sql`select id, title, body from admin_saved_replies order by title limit 30` as unknown as Promise<{ id: number; title: string; body: string }[]>,
    sql`select id, title from help_articles order by updated_at desc limit 10` as unknown as Promise<{ id: number; title: string }[]>,
    m.member_id ? (sql`select (select count(*)::int from support_messages where lower(email) = lower(${String(m.email)}) and id <> ${id}) other_cases,
      (select count(*)::int from listings l join "user" u on u."wpUserId" = l.owner_wp_user where u.id = ${String(m.member_id)}) listings,
      (select count(*)::int from service_orders where lower(email) = lower(${String(m.email)})) orders,
      (select count(*)::int from admin_member_restrictions where user_id = ${String(m.member_id)} and lifted_at is null and (ends_at is null or ends_at > now())) restricted` as unknown as Promise<{ other_cases: number; listings: number; orders: number; restricted: number }[]>)
      : (sql`select (select count(*)::int from support_messages where lower(email) = lower(${String(m.email)}) and id <> ${id}) other_cases, 0 listings, (select count(*)::int from service_orders where lower(email) = lower(${String(m.email)})) orders, 0 restricted` as unknown as Promise<{ other_cases: number; listings: number; orders: number; restricted: number }[]>),
  ]);
  const mode = sp.mode === "note" ? "note" : "reply";
  const d = draft[0] && draft[0].kind === mode ? draft[0] : null;
  const L = linked[0]!;
  const st = String(m.status);
  const overdue = m.due && new Date(String(m.due)) < new Date();
  const blocker = sendingBlocker();
  const H = () => <><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} /></>;
  const target = `composer-${id}`;
  return (
    <aside className="panel drawer" aria-label="Case">
      <div className="drawer-h"><div style={{ minWidth: 0 }}><div className="muted small">Case #{id} · {String(m.topic || "General")}</div><h2>{String(m.subject || "(no subject)")}</h2>
        <div className="muted small">{String(m.name)} · {pii ? String(m.email) : maskEmail(String(m.email))}</div>
        <div className="states"><span className={`pill ${ST_LABEL[st]![1]}`}>{ST_LABEL[st]![0]}</span>{overdue ? <span className="pill bad">Overdue</span> : m.due ? <span className="pill muted">Due {when(String(m.due))}</span> : null}
          {m.member_id ? <a className="pill" href={`/manage/members/?open=${m.member_id}`}>Member account</a> : <span className="pill muted">Not a member</span>}</div></div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>

      <div className="row-actions">
        <form action={assignCase} className="filters" style={{ margin: 0 }}><H /><input type="hidden" name="version" value={String(m.version)} />
          {people.length ? <select name="assignee" defaultValue={String(m.assignee_id ?? "")} aria-label="Owner"><option value="">Unassigned</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select> : <input type="hidden" name="assignee" value={m.assignee_id === staff.id ? "" : "me"} />}
          <button className="btn-a ghost sm">{people.length ? "Save owner" : m.assignee_id === staff.id ? "Unassign me" : "Assign to me"}</button></form>
        {st !== "resolved" && st !== "spam" && <form action={resolveCase} style={{ margin: 0 }}><H /><button className="btn-a sm" data-confirm="Resolve this case? No message is sent."><Icon name="check" size={16} /> Resolve</button></form>}
        <form action={setStatus} style={{ margin: 0, display: "flex", gap: 6 }}><H />
          {st === "resolved" || st === "spam" ? <button className="btn-a ghost sm" name="status" value="open">Reopen</button> : <>
            {st !== "waiting" && <button className="btn-a ghost sm" name="status" value="waiting">Waiting on customer</button>}
            {st === "waiting" && <button className="btn-a ghost sm" name="status" value="open">Back to awaiting reply</button>}
            <button className="btn-a ghost sm" name="status" value="spam">Spam</button></>}
        </form>
      </div>

      <h3>Conversation</h3>
      <ul className="convo">
        <li><div className="meta"><b>{String(m.name)}</b> · {when(String(m.received_at))} · via contact form</div>{String(m.body)}</li>
        {thread.map((r) => (
          <li key={r.id} className={r.kind === "note" ? "note" : "staff"}>
            <div className="meta"><b>{r.author ?? "Staff"}</b> · {when(r.created_at)} · {r.kind === "note" ? <span className="pill muted"><Icon name="lock" size={12} /> Internal note</span> : r.delivery ? <span className={`pill ${OUTBOX_LABEL[r.delivery].tone}`}>{OUTBOX_LABEL[r.delivery].text}</span> : null}</div>
            {r.body}
            {r.kind === "reply" && r.status_note && <div className="small muted" style={{ marginTop: 6 }}>{r.status_note}</div>}
          </li>
        ))}
      </ul>

      {st !== "spam" && (
        <div className={mode === "note" ? "note-mode" : ""} style={{ marginTop: 10 }}>
          <nav className="seg" aria-label="Composer">
            <a href={link(BASE, sp, { mode: undefined })} aria-current={mode === "reply" ? "page" : undefined}><Icon name="send" size={14} /> Reply to customer</a>
            <a href={link(BASE, sp, { mode: "note" })} aria-current={mode === "note" ? "page" : undefined}><Icon name="lock" size={14} /> Internal note</a>
          </nav>
          <form action={mode === "reply" ? sendReply : caseNote} data-warn>
            <H /><input type="hidden" name="token" value={randomUUID()} /><input type="hidden" name="kind" value={mode} />
            <label className="sr-only" htmlFor={target}>{mode === "reply" ? "Reply to the customer" : "Internal note"}</label>
            <textarea id={target} name="body" defaultValue={d?.body ?? ""} maxLength={10000} style={{ minHeight: 140, marginTop: 8 }} data-draft={`support-${id}-${mode}`}
              placeholder={mode === "reply" ? `Write to ${String(m.name)}…` : "Only staff can see this."} />
            {mode === "reply" && saved.length > 0 && <div className="row-actions" style={{ flexWrap: "wrap" }}><span className="small muted">Saved replies:</span>{saved.slice(0, 8).map((r) => <InsertText key={r.id} target={target} text={r.body.replaceAll("{name}", String(m.name).split(" ")[0] || "there")} label={r.title} />)}</div>}
            <div className="row-actions">
              <button className="btn-a" data-confirm={mode === "reply" ? `Send this reply to ${String(m.name)}?` : undefined}>{mode === "reply" ? <><Icon name="send" size={16} /> Send reply</> : "Add internal note"}</button>
              <button className="btn-a ghost" formAction={saveCaseDraft}>Save draft</button>
              {d && <span className="muted small">Draft saved {ago(d.updated_at)}</span>}
            </div>
            <p className="muted small">{mode === "reply" ? (blocker ? `Not emailed yet: ${blocker} The reply is kept on the case marked "Not sent".` : "Emailed to the customer and recorded here. Sending doesn't resolve the case.") : "Internal notes are never sent to the customer."}</p>
          </form>
        </div>
      )}

      <h3 style={{ marginTop: 14 }}>Linked records</h3>
      <ul className="list">
        <li><span className="ico"><Icon name="headset" /></span><span className="grow"><b>{L.other_cases}</b><span>Other cases from this address</span></span>{L.other_cases > 0 && <a href={link(BASE, {}, { q: String(m.email) })}>View</a>}</li>
        {m.member_id && <li><span className="ico"><Icon name="book" /></span><span className="grow"><b>{L.listings}</b><span>Listings owned</span></span></li>}
        <li><span className="ico"><Icon name="megaphone" /></span><span className="grow"><b>{L.orders}</b><span>Promotion and listing orders</span></span>{L.orders > 0 && <a href="/manage/inbox/?type=advert">Open inbox</a>}</li>
        {L.restricted > 0 && <li><span className="ico"><Icon name="shield" /></span><span className="grow"><b>Restricted</b><span>This member has an active restriction</span></span></li>}
      </ul>
      {articles.length > 0 && <><h3 style={{ marginTop: 12 }}>Help articles</h3><ul className="small">{articles.map((a) => <li key={a.id}><a href={link(BASE, {}, { tab: "help", edit: String(a.id) })}>{a.title}</a></li>)}</ul></>}
      <h3 style={{ marginTop: 12 }}>Activity</h3>
      <RecordTimeline type="support" id={id} extra={[{ at: String(m.received_at), text: "Message received from the contact form" }]} />
    </aside>
  );
}

async function Delivery() {
  const rows = (await sql`select o.id, o.subject, o.status, o.status_note, o.to_address, o.object_type, o.object_id, o.created_at, u.name author
    from admin_messages o left join "user" u on u.id = o.created_by where o.created_at > now() - interval '30 days' order by (o.status in ('not_sent','failed')) desc, o.created_at desc limit 100`) as { id: number; subject: string; status: keyof typeof OUTBOX_LABEL; status_note: string; to_address: string; object_type: string; object_id: string; created_at: string; author: string | null }[];
  const href = (t: string, id: string) => t === "support" ? `/manage/support/?open=${id}` : t === "member" ? `/manage/members/?open=${id}` : t === "flag" ? `/manage/community/?tab=reports&open=${id}` : `/manage/inbox/?open=${t}:${id}`;
  return (
    <>
      <p className="muted small">Every message the portal sent or tried to send in the last 30 days. Undelivered ones are listed first.</p>
      {!rows.length ? <div className="empty"><b>No messages in the last 30 days.</b></div> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Message</th><th>To</th><th>Result</th><th>When</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td><a className="ttl" href={href(r.object_type, r.object_id)}>{r.subject}</a><span className="sub">{r.object_type} #{r.object_id} · {r.author ?? "Staff"}</span></td><td className="small">{maskEmail(r.to_address)}</td>
            <td><span className={`pill ${OUTBOX_LABEL[r.status].tone}`}>{OUTBOX_LABEL[r.status].text}</span>{r.status_note && <span className="sub">{r.status_note}</span>}</td><td className="small">{ago(r.created_at)}</td></tr>)}</tbody></table></div>
      )}
    </>
  );
}

async function SavedReplies({ sp, here }: { sp: SP; here: string }) {
  const rows = (await sql`select r.id, r.title, r.body, r.updated_at, u.name from admin_saved_replies r left join "user" u on u.id = r.created_by order by r.title`) as { id: number; title: string; body: string; updated_at: string; name: string | null }[];
  const edit = rows.find((r) => String(r.id) === sp.edit);
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div>
        {!rows.length ? <div className="empty"><b>No saved replies yet.</b>Write the answers you give most often; they appear as buttons under the reply box.</div> : (
          <ul className="list">{rows.map((r) => <li key={r.id}><span className="grow"><b>{r.title}</b><span>{r.body.slice(0, 120)}{r.body.length > 120 ? "…" : ""}</span></span><a className="btn-a ghost sm" href={link(BASE, { tab: "replies" }, { edit: String(r.id) })}>Edit</a></li>)}</ul>
        )}
      </div>
      <form action={saveSavedReply} className="panel" data-warn>
        <input type="hidden" name="return" value={link(BASE, { tab: "replies" })} />{edit && <input type="hidden" name="reply" value={edit.id} />}
        <h3>{edit ? "Edit saved reply" : "New saved reply"}</h3>
        <div className="field"><label htmlFor="srt">Name</label><input id="srt" name="title" defaultValue={edit?.title} required maxLength={120} /></div>
        <div className="field"><label htmlFor="srb">Text</label><textarea id="srb" name="body" defaultValue={edit?.body} required maxLength={5000} style={{ minHeight: 160 }} /><span className="hint">{"{name}"} becomes the customer&apos;s first name.</span></div>
        <div className="row-actions"><button className="btn-a">Save</button>{edit && <button className="btn-a ghost" formAction={deleteSavedReply} name="reply" value={edit.id} data-confirm="Remove this saved reply?">Remove</button>}{edit && <a href={link(BASE, { tab: "replies" })}>Cancel</a>}</div>
        <input type="hidden" name="_here" value={here} />
      </form>
    </div>
  );
}

async function HelpArticles({ sp, here }: { sp: SP; here: string }) {
  const rows = (await sql`select a.id, a.title, a.body, a.tags, a.updated_at, u.name from help_articles a left join "user" u on u.id = a.updated_by order by a.updated_at desc`) as { id: number; title: string; body: string; tags: string; updated_at: string; name: string | null }[];
  const edit = rows.find((r) => String(r.id) === sp.edit);
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div>
        <p className="muted small">Internal answers for the support team. Public help pages are written in Content &amp; Media.</p>
        {!rows.length ? <div className="empty"><b>No help articles yet.</b></div> : (
          <ul className="list">{rows.map((r) => <li key={r.id}><span className="grow"><b>{r.title}</b><span>{r.tags || "No tags"} · updated {day(r.updated_at)} by {r.name ?? "staff"}</span></span><a className="btn-a ghost sm" href={link(BASE, { tab: "help" }, { edit: String(r.id) })}>Open</a></li>)}</ul>
        )}
      </div>
      <form action={saveHelpArticle} className="panel" data-warn>
        <input type="hidden" name="return" value={link(BASE, { tab: "help" })} />{edit && <input type="hidden" name="article" value={edit.id} />}
        <h3>{edit ? "Edit article" : "New article"}</h3>
        <div className="field"><label htmlFor="hat">Title</label><input id="hat" name="title" defaultValue={edit?.title} required maxLength={200} /></div>
        <div className="field"><label htmlFor="hag">Tags</label><input id="hag" name="tags" defaultValue={edit?.tags} maxLength={200} placeholder="claims, payments, directory" /></div>
        <div className="field"><label htmlFor="hab">Article</label><textarea id="hab" name="body" defaultValue={edit?.body} required maxLength={20000} style={{ minHeight: 220 }} /></div>
        <div className="row-actions"><button className="btn-a">Save article</button>{edit && <a href={link(BASE, { tab: "help" })}>New article</a>}</div>
        <input type="hidden" name="_here" value={here} />
      </form>
    </div>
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

