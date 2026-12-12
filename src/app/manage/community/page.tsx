import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { ago, plain, day } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { setPostStatus, updateTopic, reviewReport, decideAppeal, saveCategory, mergeCategory, createAnnouncement } from "./actions";
import { toggleCheck } from "../inbox/actions";
import { checksFor, missingRequired } from "@/lib/admin/checks";
import { POLICIES } from "@/lib/admin/community";
import { sendingBlocker } from "@/lib/admin/outbox";
import { Checklist, RecordMessages } from "@/components/admin/Messages";
import { RecordTimeline } from "@/components/admin/Timeline";
import { when } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Community & Moderation" };
type SP = { tab?: string; q?: string; status?: string; page?: string; open?: string; new?: string; edit?: string; merge?: string; into?: string; ok?: string; err?: string };
const BASE = "/manage/community/";
const PER = 30;

export default async function Community({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("community.moderate", "/manage/community/");
  const sp = await searchParams;
  const tab = ["posts", "reports", "topics", "categories", "appeals", "rules"].includes(sp.tab ?? "") ? sp.tab! : "topics";
  const q = (sp.q ?? "").slice(0, 80);
  const like = `%${q}%`;
  const page = pageNum(sp.page);
  const here = link("/manage/community/", sp);
  const [stats] = (await sql`select (select count(*)::int from forum_posts where status = 'pending') held, (select count(*)::int from moderation_flags where status = 'open') flags,
    (select count(*)::int from forum_topics where status = 'publish' and not private and not closed) open_topics, (select count(*)::int from moderation_appeals where status = 'open') appeals,
    (select count(*)::int from forum_posts where status = 'hidden') hidden,
    (select count(*)::int from forum_topics t where t.status = 'publish' and not t.private and not exists (select 1 from forum_posts p where p.topic_id = t.id and not p.is_first and p.status = 'publish')) unanswered`) as { held: number; flags: number; hidden: number; unanswered: number; open_topics: number; appeals: number }[];
  const forums = (await sql`select f.id, f.title, f.slug, f.is_cat, f.parent_id, (select count(*)::int from forum_topics t where t.forum_id = f.id) topics,
    (select count(*)::int from forum_posts p join forum_topics t on t.id = p.topic_id where t.forum_id = f.id) posts, f.description, f.sort, coalesce(s.hidden, false) hidden
    from forums f left join forum_category_settings s on s.forum_id = f.id order by f.sort, f.id`) as Forum[];

  return (
    <>
      <div className="adm-head"><div><h1>Community</h1><p>Tokunbo Connect conversations, reports, categories and appeals. Nothing is deleted: hidden posts keep their address and can be restored. <a href="/manage/community/spam/">Spam shield</a></p></div>
        <div className="actions"><a className="btn-a" href={link(BASE, sp, { new: "announcement", open: undefined })}><Icon name="megaphone" size={18} /> Create announcement</a></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <a className="panel kpi" href={link(BASE, {}, { tab: "topics" })}><span className="ico"><Icon name="chat" /></span><span><span className="lbl">Open discussions</span><span className="val">{stats!.open_topics}</span><span className="sub">{stats!.held} posts held for review</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "reports" })}><span className="ico"><Icon name="flag" /></span><span><span className="lbl">Reports to review</span><span className="val">{stats!.flags}</span><span className="sub">{stats!.hidden} posts hidden</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "topics", status: "unanswered" })}><span className="ico"><Icon name="clock" /></span><span><span className="lbl">Unanswered</span><span className="val">{stats!.unanswered}</span><span className="sub">No reply yet</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "appeals" })}><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Open appeals</span><span className="val">{stats!.appeals}</span><span className="sub">Decided by a second moderator</span></span></a>
      </section>
      <div className={sp.new || (sp.open && tab === "reports") || (sp.edit && tab === "categories") ? "split" : ""}>
        <section className="panel" data-autoopen>
          <nav className="tabs">{[["topics", "Discussions"], ["reports", "Reports"], ["categories", "Categories"], ["appeals", "Appeals"], ["posts", "Posts & replies"], ["rules", "Rules"]].map(([k, l]) => (
            <a key={k} href={link(BASE, {}, { tab: k === "topics" ? undefined : k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
          {tab === "posts" && <Posts q={q} like={like} status={sp.status} page={page} sp={sp} here={here} />}
          {tab === "topics" && <Topics q={q} like={like} status={sp.status} page={page} sp={sp} here={here} forums={forums.filter((f) => !f.is_cat)} />}
          {tab === "reports" && <Reports sp={sp} />}
          {tab === "categories" && <Categories forums={forums} sp={sp} />}
          {tab === "appeals" && <Appeals here={here} staffId={staff.id} />}
          {tab === "rules" && (
            <div>
              <p>What the site does automatically today:</p>
              <ul>
                <li>New members post at most 6 times in 10 minutes (new site).</li>
                <li>The WordPress spam shield holds sales pitches, repeated text and link-heavy posts. Those holds arrive here as Reports and in the Approval Inbox.</li>
                <li>A report is a question, not a verdict. Each decision needs the review checklist, cites a rule, and is recorded with who made it.</li>
                <li>Appeals go to a different moderator than the one who decided.</li>
              </ul>
              <p className="muted small">Private messages are not browsable here.</p>
            </div>
          )}
        </section>
        {sp.new === "announcement" ? <Announcement forums={forums.filter((f) => !f.is_cat)} sp={sp} />
          : sp.open && tab === "reports" ? <ReportPanel id={sp.open} sp={sp} canRestrict={staff.caps.has("members.suspend")} />
          : sp.edit && tab === "categories" ? <CategoryPanel forums={forums} sp={sp} /> : null}
      </div>
    </>
  );
}

async function Posts({ q, like, status, page, sp, here }: { q: string; like: string; status?: string; page: number; sp: SP; here: string }) {
  const st = ["publish", "hidden", "pending"].includes(status ?? "") ? status! : "";
  const rows = (await sql`select p.id, p.body, p.status, p.is_first, p.created_at, t.title, t.slug, f.slug fslug, u.name author, u.id uid
    from forum_posts p join forum_topics t on t.id = p.topic_id join forums f on f.id = t.forum_id left join "user" u on u.id = p.user_id
    where not p.private and (${st} = '' or p.status = ${st}) and (${q} = '' or p.body ilike ${like} or t.title ilike ${like} or u.name ilike ${like})
    order by p.created_at desc limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; body: string; status: string; is_first: boolean; created_at: string; title: string; slug: string; fslug: string; author: string | null; uid: string | null }[];
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="posts" />
        <input type="search" name="q" defaultValue={q} placeholder="Search posts, titles or authors" aria-label="Search posts" />
        <select name="status" defaultValue={st} aria-label="Status"><option value="">Any status</option><option value="publish">Published</option><option value="pending">Held</option><option value="hidden">Hidden</option></select>
        <button className="btn-a ghost">Filter</button></form>
      {rows.length === 0 ? <div className="empty"><b>No posts match.</b></div> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Post</th><th>Author</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{rows.slice(0, PER).map((p) => (
            <tr key={p.id}>
              <td><a className="ttl" href={`/community/${p.fslug}/${p.slug}/`} target="_blank" rel="noopener">{p.is_first ? p.title : `Reply in ${p.title}`}</a><span className="sub">{plain(p.body, 140)}</span><span className="sub">#{p.id} · {ago(p.created_at)}</span></td>
              <td>{p.uid ? <a href={`/manage/members/?open=${p.uid}`}>{p.author}</a> : "Guest"}</td>
              <td><span className={`pill ${p.status === "publish" ? "ok" : p.status === "hidden" ? "muted" : "warn"}`}>{p.status === "publish" ? "Published" : p.status === "hidden" ? "Hidden" : "Held"}</span></td>
              <td>
                <form action={setPostStatus} className="filters" style={{ margin: 0, flexWrap: "nowrap" }}>
                  <input type="hidden" name="post" value={p.id} /><input type="hidden" name="return" value={here} />
                  {p.status === "publish" ? <><input name="reason" placeholder="Reason" aria-label="Reason for hiding" style={{ width: 120 }} /><button className="btn-a ghost sm" name="status" value="hidden">Hide</button></>
                    : <button className="btn-a ghost sm" name="status" value="publish">{p.status === "pending" ? "Publish" : "Restore"}</button>}
                </form>
              </td>
            </tr>
          ))}</tbody></table></div>
      )}
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/community/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/community/", sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function Topics({ q, like, status, page, sp, here, forums }: { q: string; like: string; status?: string; page: number; sp: SP; here: string; forums: { id: number; title: string }[] }) {
  const rows = (await sql`select t.id, t.title, t.slug, t.closed, t.sticky, t.solved, t.status, t.views, t.created_at, t.forum_id, f.slug fslug, f.title ftitle,
      (select count(*)::int from forum_posts p where p.topic_id = t.id and p.status = 'publish' and not p.is_first) replies
    from forum_topics t join forums f on f.id = t.forum_id
    where not t.private and (${q} = '' or t.title ilike ${like})
      and (${status ?? ""} <> 'unanswered' or not exists (select 1 from forum_posts p where p.topic_id = t.id and not p.is_first and p.status = 'publish'))
    order by t.sticky desc, coalesce(t.last_post_at, t.created_at) desc limit ${PER + 1} offset ${(page - 1) * PER}`) as { id: number; title: string; slug: string; closed: boolean; sticky: boolean; solved: boolean; status: string; views: number; created_at: string; forum_id: number; fslug: string; ftitle: string; replies: number }[];
  return (
    <>
      <form className="filters" method="get"><input type="hidden" name="tab" value="topics" />
        <input type="search" name="q" defaultValue={q} placeholder="Search conversation titles" aria-label="Search conversations" />
        <select name="status" defaultValue={status ?? ""} aria-label="Filter"><option value="">All</option><option value="unanswered">Unanswered</option></select>
        <button className="btn-a ghost">Filter</button></form>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Conversation</th><th className="num">Replies</th><th>State</th><th>Actions</th></tr></thead>
        <tbody>{rows.slice(0, PER).map((t) => (
          <tr key={t.id}>
            <td><a className="ttl" href={`/community/${t.fslug}/${t.slug}/`} target="_blank" rel="noopener">{t.title}</a><span className="sub">{t.ftitle} · {day(t.created_at)} · {t.views} views</span></td>
            <td className="num">{t.replies}</td>
            <td>{t.sticky && <span className="pill">Pinned</span>} {t.closed && <span className="pill muted">Locked</span>} {t.solved && <span className="pill ok">Solved</span>} {t.status !== "publish" && <span className="pill warn">{t.status}</span>}</td>
            <td>
              <form action={updateTopic} className="filters" style={{ margin: 0 }}>
                <input type="hidden" name="topic" value={t.id} /><input type="hidden" name="return" value={here} />
                <button className="btn-a ghost sm" name="op" value="pin">{t.sticky ? "Unpin" : "Pin"}</button>
                <button className="btn-a ghost sm" name="op" value="lock">{t.closed ? "Unlock" : "Lock"}</button>
                <button className="btn-a ghost sm" name="op" value="solved">{t.solved ? "Unsolve" : "Solved"}</button>
                <select name="forum" defaultValue="" aria-label="Move to category"><option value="">Move to…</option>{forums.filter((f) => f.id !== t.forum_id).map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}</select>
                <button className="btn-a ghost sm" name="op" value="move">Move</button>
              </form>
            </td>
          </tr>
        ))}</tbody></table></div>
      <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{(page - 1) * PER + Math.min(rows.length, PER)}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/community/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/community/", sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

type Forum = { id: number; title: string; slug: string; is_cat: boolean; parent_id: number | null; topics: number; posts: number; description: string; sort: number; hidden: boolean };

async function Reports({ sp }: { sp: SP }) {
  const st = ["open", "upheld", "dismissed"].includes(sp.status ?? "") ? sp.status! : "open";
  const rows = (await sql`select f.id, f.kind, f.content_type, f.score, f.reason, f.summary, f.preview, f.status, f.created_at, u.name author, u.id uid,
      (select count(*)::int from moderation_flags x where x.user_id = f.user_id) repeat, coalesce(w.escalated, false) escalated
    from moderation_flags f left join "user" u on u.id = f.user_id left join admin_work w on w.object_type = 'flag' and w.object_id = f.id::text
    where f.status = ${st} order by coalesce(w.escalated, false) desc, f.created_at desc limit 100`) as { id: number; kind: string; content_type: string; score: number; reason: string; summary: string; preview: string; status: string; created_at: string; author: string | null; uid: string | null; repeat: number; escalated: boolean }[];
  return (
    <>
      <nav className="seg" aria-label="Report status" style={{ marginBottom: 10 }}>
        {[["open", "To review"], ["upheld", "Upheld"], ["dismissed", "Dismissed"]].map(([k, l]) => <a key={k} href={link(BASE, { tab: "reports" }, { status: k === "open" ? undefined : k })} aria-current={st === k ? "page" : undefined}>{l}</a>)}
      </nav>
      {!rows.length ? <div className="empty"><b>{st === "open" ? "No reports waiting." : "Nothing here."}</b>{st === "open" ? "Reports from members and the spam shield appear here." : ""}</div> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Reported content</th><th>Author</th><th>Reason</th><th>Status</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className={sp.open === String(r.id) ? "sel" : undefined}><td><a className="ttl" href={link(BASE, sp, { open: String(r.id) })}>{plain(r.preview, 90) || `(${r.content_type})`}</a><span className="sub">{r.kind} · {r.content_type} · {ago(r.created_at)}</span></td>
              <td>{r.uid ? <a href={`/manage/members/?open=${r.uid}`}>{r.author}</a> : "Guest"}{r.repeat > 1 && <span className="sub">{r.repeat} reports total</span>}</td>
              <td className="small">{r.summary || r.reason}</td>
              <td><span className={`pill ${r.status === "open" ? "warn" : r.status === "upheld" ? "bad" : "muted"}`}>{r.status === "open" ? "To review" : r.status}</span>{r.escalated && <span className="pill bad" style={{ marginLeft: 4 }}>Escalated</span>}</td></tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}

async function ReportPanel({ id, sp, canRestrict }: { id: string; sp: SP; canRestrict: boolean }) {
  const close = link(BASE, sp, { open: undefined });
  if (!/^\d{1,12}$/.test(id)) return null;
  const [f] = (await sql`select f.*, u.name author, u.id uid, t.title topic_title, t.slug tslug, fo.slug fslug, t.closed,
      p.body post_body, p.status post_status, p.created_at post_at, coalesce(w.version, 0) wversion, coalesce(w.escalated, false) escalated
    from moderation_flags f left join "user" u on u.id = f.user_id left join forum_topics t on t.id = f.topic_id left join forums fo on fo.id = t.forum_id
    left join forum_posts p on p.id = case when f.content_type = 'post' then f.content_id else (select id from forum_posts where topic_id = f.content_id and is_first limit 1) end
    left join admin_work w on w.object_type = 'flag' and w.object_id = f.id::text where f.id = ${id}`) as Record<string, string | number | boolean | null>[];
  if (!f) return <aside className="panel drawer"><div className="empty"><b>Report not found.</b><a href={close}>Close</a></div></aside>;
  const [context, history, checks] = await Promise.all([
    f.topic_id ? (sql`select p.body, p.created_at, u.name from forum_posts p left join "user" u on u.id = p.user_id where p.topic_id = ${f.topic_id as number} and p.status = 'publish' and not p.private and p.created_at <= coalesce(${f.post_at as string | null}::timestamptz, now()) and p.id <> coalesce(${f.content_id as number | null}, 0) order by p.created_at desc limit 3` as unknown as Promise<{ body: string; created_at: string; name: string | null }[]>) : Promise.resolve([]),
    f.uid ? (sql`select (select count(*)::int from moderation_flags where user_id = ${f.uid as string} and status = 'upheld') upheld, (select count(*)::int from moderation_flags where user_id = ${f.uid as string} and status = 'dismissed') dismissed,
      (select count(*)::int from member_warnings where user_id = ${f.uid as string}) warnings, (select count(*)::int from admin_member_restrictions where user_id = ${f.uid as string}) restrictions,
      (select count(*)::int from forum_posts where user_id = ${f.uid as string} and status = 'publish') posts` as unknown as Promise<{ upheld: number; dismissed: number; warnings: number; restrictions: number; posts: number }[]>) : Promise.resolve([]),
    checksFor("flag", id),
  ]);
  const h = history[0];
  const missing = missingRequired(checks);
  const open = f.status === "open";
  const here = link(BASE, sp, {});
  const hidden = <><input type="hidden" name="type" value="flag" /><input type="hidden" name="id" value={id} /><input type="hidden" name="return" value={here} /></>;
  const blocker = sendingBlocker();
  return (
    <aside className="panel drawer" aria-label="Report review">
      <div className="drawer-h"><div style={{ minWidth: 0 }}><div className="muted small">Report #{id} · {String(f.kind)} · {ago(String(f.created_at))}</div><h2>{f.topic_title ? <span dangerouslySetInnerHTML={{ __html: String(f.topic_title) }} /> : "Reported content"}</h2>
        <div className="states"><span className={`pill ${open ? "warn" : f.status === "upheld" ? "bad" : "muted"}`}>Report: {open ? "to review" : String(f.status)}</span>{f.post_status && <span className="pill muted">Content: {f.post_status === "publish" ? "visible" : String(f.post_status)}</span>}{f.escalated && <span className="pill bad">Escalated</span>}</div></div>
        <div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <h3>Reported text</h3>
      <div className="quote">{plain(String(f.post_body ?? f.preview ?? ""), 1500) || "(content no longer available)"}</div>
      <p className="small muted">{f.uid ? <>By <a href={`/manage/members/?open=${f.uid}`}>{String(f.author)}</a></> : "By a guest"}{f.post_at ? ` · ${when(String(f.post_at))}` : ""}{f.fslug && f.tslug && <> · <a href={`/community/${f.fslug}/${f.tslug}/`} target="_blank" rel="noopener">Open conversation <Icon name="external" size={12} /></a></>}</p>
      <dl className="kv"><dt>Why it was reported</dt><dd>{String(f.summary || f.reason || f.kind)}{f.score ? ` (score ${f.score})` : ""}</dd>{f.action_taken && <><dt>Automatic action</dt><dd>{String(f.action_taken)}</dd></>}</dl>
      {context.length > 0 && <><h3>Earlier in the conversation</h3><ul className="convo">{context.reverse().map((c, i) => <li key={i}><div className="meta"><b>{c.name ?? "Guest"}</b> · {when(c.created_at)}</div>{plain(c.body, 300)}</li>)}</ul></>}
      {h && <><h3>Author history</h3><p className="small">{h.posts} published posts · {h.upheld} upheld and {h.dismissed} dismissed reports · {h.warnings} warnings · {h.restrictions} restrictions</p></>}
      <h3>Review checklist</h3>
      <Checklist checks={checks} action={toggleCheck} hidden={hidden} disabled={!open} />
      {open ? (
        <form action={reviewReport} data-warn style={{ marginTop: 10 }}>
          <input type="hidden" name="flag" value={id} /><input type="hidden" name="return" value={here} /><input type="hidden" name="version" value={Number(f.wversion)} />
          <div className="grid g2" style={{ gap: 10 }}>
            <div className="field"><label htmlFor="rpolicy">Rule broken</label><select id="rpolicy" name="policy" defaultValue=""><option value="">— none (dismissing) —</option>{POLICIES.map((p) => <option key={p}>{p}</option>)}</select></div>
            <div className="field"><label htmlFor="rdays">If restricting</label><select id="rdays" name="days" disabled={!canRestrict}><option value="7">7 days</option><option value="30">30 days</option><option value="0">Until lifted</option></select></div>
          </div>
          <div className="field"><label htmlFor="rreason">Reason <span className="muted">(recorded; needed to dismiss or escalate)</span></label><input id="rreason" name="reason" maxLength={1000} /></div>
          <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="restore" defaultChecked={f.post_status !== "publish"} /> When dismissing, make the content visible again</label>
          <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="hide" /> Also hide the content when warning, restricting or locking</label>
          <div className="field"><label htmlFor="rmsg">Message to the author <span className="muted">(optional, sent to the member)</span></label><textarea id="rmsg" name="member_message" maxLength={2000} style={{ minHeight: 60 }} /><span className="hint">{blocker ?? "Emailed and recorded on the report."}</span></div>
          <div className="field note-mode"><label htmlFor="rnote">Internal note <span className="muted">(staff only)</span></label><textarea id="rnote" name="internal" maxLength={3000} style={{ minHeight: 50 }} /></div>
          <div className="row-actions">
            <button className="btn-a ghost" name="op" value="dismiss">Dismiss report</button>
            <button className="btn-a ghost" name="op" value="warn" disabled={missing.length > 0 || !f.uid}>Warn author</button>
            <button className="btn-a wine" name="op" value="hide" disabled={missing.length > 0} data-confirm="Hide this content? It stays restorable.">Hide content</button>
            <button className="btn-a ghost" name="op" value="lock" disabled={missing.length > 0 || !f.topic_id || Boolean(f.closed)}>Lock conversation</button>
            <button className="btn-a ghost" name="op" value="restrict" disabled={missing.length > 0 || !f.uid || !canRestrict} data-confirm="Restrict this member from posting?">Restrict posting</button>
            <button className="btn-a ghost" name="op" value="escalate">Escalate</button>
          </div>
          {missing.length > 0 && <p className="small t-warn">Complete the checklist to warn, hide, lock or restrict. Dismissing and escalating don&apos;t need it.</p>}
        </form>
      ) : <p className="muted small">Decided. To change it, reopen it from the <a href={`/manage/inbox/?open=flag:${id}`}>Approval Inbox</a>.</p>}
      <h3 style={{ marginTop: 14 }}>Messages to the author</h3>
      <RecordMessages type="flag" id={id} />
      <h3 style={{ marginTop: 12 }}>Activity</h3>
      <RecordTimeline type="flag" id={id} />
    </aside>
  );
}

async function Appeals({ here, staffId }: { here: string; staffId: string }) {
  const rows = (await sql`select a.*, u.name, u.id uid,
      case when a.object_type = 'restriction' then (select r.scope || ' restriction: ' || r.reason from admin_member_restrictions r where r.id::text = a.object_id)
        else (select 'Warning (' || w.policy || '): ' || w.reason from member_warnings w where w.id::text = a.object_id) end subject,
      case when a.object_type = 'restriction' then (select r.created_by from admin_member_restrictions r where r.id::text = a.object_id)
        else (select w.created_by from member_warnings w where w.id::text = a.object_id) end orig_by, d.name decided_name
    from moderation_appeals a join "user" u on u.id = a.user_id left join "user" d on d.id = a.decided_by order by (a.status = 'open') desc, a.created_at desc limit 100`) as { id: number; uid: string; name: string; status: string; statement: string; subject: string | null; orig_by: string | null; created_at: string; decision_reason: string; decided_name: string | null }[];
  if (!rows.length) return <div className="empty"><b>No appeals.</b>Record a member&apos;s appeal from their profile in Members. It lands here for a second moderator.</div>;
  return (
    <ul className="list">{rows.map((a) => (
      <li key={a.id} style={{ display: "block" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}><b><a href={`/manage/members/?open=${a.uid}`}>{a.name}</a></b><span className={`pill ${a.status === "open" ? "warn" : a.status === "overturned" ? "ok" : "muted"}`}>{a.status}</span><span className="muted small" style={{ marginLeft: "auto" }}>{day(a.created_at)}</span></div>
        <div className="small muted">{a.subject ?? "Original decision not found"}</div>
        <div className="quote" style={{ margin: "6px 0" }}>{a.statement}</div>
        {a.status === "open" ? (a.orig_by === staffId ? <p className="small muted">You made the original decision, so another moderator decides this appeal.</p> : (
          <form action={decideAppeal}><input type="hidden" name="appeal" value={a.id} /><input type="hidden" name="return" value={here} />
            <div className="filters"><input name="reason" required minLength={5} placeholder="Decision reason (shared with the member if notified)" aria-label="Decision reason" style={{ flex: 1 }} />
              <button className="btn-a ghost sm" name="decision" value="upheld">Keep decision</button><button className="btn-a sm" name="decision" value="overturned" data-confirm="Overturn the original decision?">Overturn</button></div>
            <label className="small" style={{ display: "flex", gap: 6 }}><input type="checkbox" name="notify" defaultChecked /> Tell the member the outcome</label></form>
        )) : <p className="small">Decided by {a.decided_name ?? "staff"}: {a.decision_reason}</p>}
      </li>
    ))}</ul>
  );
}

function Categories({ forums, sp }: { forums: Forum[]; sp: SP }) {
  return (
    <>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Category</th><th className="num">Order</th><th className="num">Conversations</th><th className="num">Posts</th><th>Visibility</th><th><span className="sr-only">Edit</span></th></tr></thead>
        <tbody>{forums.map((f) => <tr key={f.id} className={sp.edit === String(f.id) ? "sel" : undefined}><td style={{ paddingLeft: f.is_cat ? 10 : 28 }}>{f.is_cat ? <b>{f.title}</b> : <a href={`/community/${f.slug}/`} target="_blank" rel="noopener">{f.title}</a>}{f.description && <span className="sub">{plain(f.description, 90)}</span>}</td>
          <td className="num">{f.sort}</td><td className="num">{f.is_cat ? "" : f.topics}</td><td className="num">{f.is_cat ? "" : f.posts}</td>
          <td>{f.hidden ? <span className="pill muted">Hidden</span> : <span className="pill ok">Visible</span>}</td>
          <td><a className="btn-a ghost sm" href={link(BASE, { tab: "categories" }, { edit: String(f.id) })}><Icon name="pencil" size={14} /> Edit</a></td></tr>)}</tbody></table></div>
      <p className="muted small">Hiding a category takes it off the community index once the public forum reads this setting; its conversations keep their addresses.</p>
    </>
  );
}

async function CategoryPanel({ forums, sp }: { forums: Forum[]; sp: SP }) {
  const f = forums.find((x) => String(x.id) === sp.edit);
  const close = link(BASE, { tab: "categories" });
  if (!f) return <aside className="panel drawer"><div className="empty"><b>Category not found.</b><a href={close}>Close</a></div></aside>;
  const into = sp.into ? forums.find((x) => String(x.id) === sp.into && !x.is_cat && x.id !== f.id) : undefined;
  const preview = into ? (await sql`select count(*)::int n, count(*) filter (where t.slug in (select slug from forum_topics where forum_id = ${into.id}))::int clash,
      (select count(*)::int from forum_posts p join forum_topics t2 on t2.id = p.topic_id where t2.forum_id = ${f.id}) posts from forum_topics t where t.forum_id = ${f.id}`) as { n: number; clash: number; posts: number }[] : [];
  const p = preview[0];
  const here = link(BASE, sp, {});
  return (
    <aside className="panel drawer" aria-label="Edit category">
      <div className="drawer-h"><div><div className="muted small">{f.is_cat ? "Section" : "Category"} · /community/{f.slug}/</div><h2>{f.title}</h2></div><div className="x"><a href={close} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <form action={saveCategory} data-warn>
        <input type="hidden" name="forum" value={f.id} /><input type="hidden" name="return" value={here} />
        <div className="field"><label htmlFor="ctitle">Name</label><input id="ctitle" name="title" defaultValue={f.title} required maxLength={120} /></div>
        <div className="field"><label htmlFor="cdesc">Description</label><textarea id="cdesc" name="description" defaultValue={f.description} maxLength={500} style={{ minHeight: 60 }} /></div>
        <div className="field"><label htmlFor="csort">Order</label><input id="csort" name="sort" type="number" min={0} max={9999} defaultValue={f.sort} /></div>
        <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="hidden" defaultChecked={f.hidden} /> Hidden from the community index</label>
        <button className="btn-a">Save category</button>
        <p className="muted small">The address (/community/{f.slug}/) doesn&apos;t change, so existing links keep working.</p>
      </form>
      {!f.is_cat && (
        <>
          <hr className="sep" />
          <h3>Merge into another category</h3>
          <form method="get" className="filters"><input type="hidden" name="tab" value="categories" /><input type="hidden" name="edit" value={f.id} />
            <select name="into" defaultValue={sp.into ?? ""} aria-label="Merge into"><option value="">Choose a category…</option>{forums.filter((x) => !x.is_cat && x.id !== f.id).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
            <button className="btn-a ghost sm">Preview impact</button></form>
          {into && p && (
            <div className="banner info" style={{ display: "block" }}>
              <b>Impact preview</b>
              <ul className="small" style={{ margin: "6px 0" }}>
                <li>{p.n} conversation{p.n === 1 ? "" : "s"} ({p.posts} posts) move to {into.title}.</li>
                <li>{p.n + 1} redirects are added so old addresses keep working.</li>
                <li>{f.title} is hidden afterwards, not deleted.</li>
                {p.clash > 0 && <li className="t-warn">{p.clash} conversation{p.clash === 1 ? "" : "s"} share an address with ones in {into.title}. Move or rename those first; the merge will refuse.</li>}
              </ul>
              <form action={mergeCategory}><input type="hidden" name="from" value={f.id} /><input type="hidden" name="into" value={into.id} /><input type="hidden" name="expected" value={p.n} /><input type="hidden" name="return" value={here} />
                <button className="btn-a wine sm" disabled={p.clash > 0} data-confirm={`Move ${p.n} conversations into ${into.title}?`}>Merge {p.n} conversations</button></form>
            </div>
          )}
        </>
      )}
    </aside>
  );
}

function Announcement({ forums, sp }: { forums: Forum[]; sp: SP }) {
  return (
    <aside className="panel drawer" aria-label="Create announcement">
      <div className="drawer-h"><div><div className="muted small">Pinned conversation</div><h2>Create announcement</h2></div><div className="x"><a href={link(BASE, sp, { new: undefined })} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <form action={createAnnouncement} data-warn>
        <input type="hidden" name="return" value={link(BASE, sp, { new: undefined })} />
        <div className="field"><label htmlFor="aforum">Category</label><select id="aforum" name="forum" required defaultValue="">{[<option key="" value="">Choose…</option>, ...forums.filter((f) => !f.hidden).map((f) => <option key={f.id} value={f.id}>{f.title}</option>)]}</select></div>
        <div className="field"><label htmlFor="atitle">Title</label><input id="atitle" name="title" required minLength={3} maxLength={200} /></div>
        <div className="field"><label htmlFor="abody">Message</label><textarea id="abody" name="body" required minLength={10} maxLength={20000} style={{ minHeight: 180 }} data-draft="announcement" /><span className="hint">Blank lines separate paragraphs.</span></div>
        <label className="small" style={{ display: "flex", gap: 6, marginBottom: 8 }}><input type="checkbox" name="lock" /> Lock replies</label>
        <button className="btn-a" data-confirm="Post this announcement publicly and pin it?">Post and pin</button>
        <p className="muted small">Posts publicly under your name and pins it to the top of the category. You can unpin, lock or hide it later.</p>
      </form>
    </aside>
  );
}
