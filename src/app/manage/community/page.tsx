import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { ago, plain, day } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { setPostStatus, updateTopic } from "./actions";

export const metadata: Metadata = { title: "Community & Moderation" };
type SP = { tab?: string; q?: string; status?: string; page?: string; ok?: string; err?: string };
const PER = 30;

export default async function Community({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCap("community.moderate", "/manage/community/");
  const sp = await searchParams;
  const tab = ["posts", "reports", "topics", "categories", "appeals", "rules"].includes(sp.tab ?? "") ? sp.tab! : "posts";
  const q = (sp.q ?? "").slice(0, 80);
  const like = `%${q}%`;
  const page = pageNum(sp.page);
  const here = link("/manage/community/", sp);
  const [stats] = (await sql`select (select count(*)::int from forum_posts where status = 'pending') held, (select count(*)::int from moderation_flags where status = 'open') flags,
    (select count(*)::int from forum_posts where status = 'hidden') hidden,
    (select count(*)::int from forum_topics t where t.status = 'publish' and not t.private and not exists (select 1 from forum_posts p where p.topic_id = t.id and not p.is_first and p.status = 'publish')) unanswered`) as { held: number; flags: number; hidden: number; unanswered: number }[];
  const forums = (await sql`select f.id, f.title, f.slug, f.is_cat, f.parent_id, (select count(*)::int from forum_topics t where t.forum_id = f.id) topics,
    (select count(*)::int from forum_posts p join forum_topics t on t.id = p.topic_id where t.forum_id = f.id) posts from forums f order by f.sort`) as { id: number; title: string; slug: string; is_cat: boolean; parent_id: number | null; topics: number; posts: number }[];

  return (
    <>
      <div className="adm-head"><div><h1>Community &amp; Moderation</h1><p>The Tokunbo Connect forum: posts, flags, conversations and categories. Nothing is deleted; hidden posts keep their address.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        <a className="panel kpi" href="/manage/inbox/?type=forum"><span className="ico"><Icon name="inbox" /></span><span><span className="lbl">Held for review</span><span className="val">{stats!.held}</span></span></a>
        <a className="panel kpi" href={link("/manage/community/", {}, { tab: "reports" })}><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Open spam flags</span><span className="val">{stats!.flags}</span></span></a>
        <a className="panel kpi" href={link("/manage/community/", {}, { tab: "posts", status: "hidden" })}><span className="ico"><Icon name="close" /></span><span><span className="lbl">Hidden posts</span><span className="val">{stats!.hidden}</span></span></a>
        <a className="panel kpi" href={link("/manage/community/", {}, { tab: "topics", status: "unanswered" })}><span className="ico"><Icon name="chat" /></span><span><span className="lbl">Unanswered questions</span><span className="val">{stats!.unanswered}</span></span></a>
      </section>
      <section className="panel">
        <nav className="tabs">{[["posts", "Posts & replies"], ["reports", "Reports"], ["topics", "Conversations"], ["categories", "Categories"], ["appeals", "Appeals"], ["rules", "Rules"]].map(([k, l]) => (
          <a key={k} href={link("/manage/community/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
        {tab === "posts" && <Posts q={q} like={like} status={sp.status} page={page} sp={sp} here={here} />}
        {tab === "topics" && <Topics q={q} like={like} status={sp.status} page={page} sp={sp} here={here} forums={forums.filter((f) => !f.is_cat)} />}
        {tab === "reports" && <Reports />}
        {tab === "categories" && (
          <table className="tbl"><thead><tr><th>Category</th><th className="num">Conversations</th><th className="num">Posts</th></tr></thead>
            <tbody>{forums.map((f) => <tr key={f.id}><td style={{ paddingLeft: f.is_cat ? 10 : 28 }}>{f.is_cat ? <b>{f.title}</b> : <a href={`/community/${f.slug}/`} target="_blank" rel="noopener">{f.title}</a>}</td><td className="num">{f.is_cat ? "" : f.topics}</td><td className="num">{f.is_cat ? "" : f.posts}</td></tr>)}</tbody></table>
        )}
        {tab === "appeals" && <div className="empty"><b>No appeals yet.</b>Members restricted in Members &amp; Organizations can reply to the decision; appeals will be logged against the restriction. A member-facing appeal form arrives with member profiles on the new site.</div>}
        {tab === "rules" && (
          <div>
            <p>What the site does automatically today:</p>
            <ul>
              <li>New members post at most 6 times in 10 minutes (new site).</li>
              <li>The WordPress spam shield (Snippets 126 and 277) holds sales pitches, repeated text and link-heavy posts. Those holds arrive here as Reports and in the Approval Inbox.</li>
              <li>Staff can hide, restore, lock, pin, mark solved and move conversations. Moves add a redirect from the old address.</li>
              <li>Posts whose title and body don&apos;t match (for example a superfoods title over a forex story) should be held and reviewed, not deleted.</li>
            </ul>
            <p className="muted small">Private messages are not browsable here. Access to a reported message will be limited to its report.</p>
          </div>
        )}
      </section>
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
      <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/community/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/community/", sp, { page: String(page + 1) })}>Next</a>}</div>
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
      <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/community/", sp, { page: String(page - 1) })}>Previous</a>}{rows.length > PER && <a className="btn-a wine sm" href={link("/manage/community/", sp, { page: String(page + 1) })}>Next</a>}</div>
    </>
  );
}

async function Reports() {
  const rows = (await sql`select f.id, f.kind, f.content_type, f.score, f.reason, f.summary, f.preview, f.status, f.created_at, u.name author, u.id uid,
      (select count(*)::int from moderation_flags x where x.user_id = f.user_id) repeat
    from moderation_flags f left join "user" u on u.id = f.user_id order by (f.status = 'open') desc, f.created_at desc limit 100`) as { id: number; kind: string; content_type: string; score: number; reason: string; summary: string; preview: string; status: string; created_at: string; author: string | null; uid: string | null; repeat: number }[];
  if (!rows.length) return <div className="empty"><b>No reports.</b></div>;
  return (
    <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Flagged content</th><th>Author</th><th>Reason</th><th>Status</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}><td><a className="ttl" href={`/manage/inbox/?open=flag:${r.id}`}>{plain(r.preview, 90) || `(${r.content_type})`}</a><span className="sub">{r.kind} · score {r.score} · {ago(r.created_at)}</span></td>
          <td>{r.uid ? <a href={`/manage/members/?open=${r.uid}`}>{r.author}</a> : "Guest"}{r.repeat > 1 && <span className="sub">{r.repeat} flags total</span>}</td>
          <td className="small">{r.summary || r.reason}</td>
          <td><span className={`pill ${r.status === "open" ? "warn" : "muted"}`}>{r.status}</span></td></tr>
      ))}</tbody></table></div>
  );
}
