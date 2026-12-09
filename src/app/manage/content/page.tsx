import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can, staffUsers, type Staff } from "@/lib/admin/permissions";
import { articleRows, feedRows, publishDue, KIND_LABEL, KIND_ICON, WF_LABEL, WF_TONE, WORKFLOWS, NEW_POST_MIN, readingTime, type Row, type Kind, type Workflow } from "@/lib/admin/content";
import { publishChecks, missingRequired } from "@/lib/admin/checks";
import { ZONES, utcToZonedInput, zonedLabel, zonedDay } from "@/lib/admin/tz";
import { ago, when, day, plain, iso } from "@/lib/admin/format";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { RecordTimeline } from "@/components/admin/Timeline";
import { Checklist } from "@/components/admin/Messages";
import { createContent, saveDraft, saveDetails, toggleContentCheck, transition, recordCorrection, restoreRevision } from "./actions";

export const metadata: Metadata = { title: "Content & Media" };

type SP = { type?: string; q?: string; status?: string; cat?: string; owner?: string; from?: string; to?: string; page?: string; open?: string; ptab?: string; view?: string; cal?: string; d?: string; pv?: string; new?: string; expand?: string; ok?: string; err?: string };
const BASE = "/manage/content/";
const PER = 20;
const TYPE_TABS: [string, string][] = [["all", "All content"], ["article", "Articles"], ["news", "News links"], ["music", "Music"], ["video", "Videos"], ["movie", "Movies"]];

export default async function Content({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("content.edit", BASE);
  const sp = await searchParams;
  await publishDue().catch(() => 0);
  const type = TYPE_TABS.some(([k]) => k === sp.type) ? sp.type! : "all";
  const [articles, feeds, people] = await Promise.all([articleRows(), feedRows(), staffUsers()]);
  const all = [...articles, ...feeds.rows];
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 80);
  const rows = all.filter((r) => (type === "all" || r.kind === type)
    && (!sp.status || r.workflow === sp.status)
    && (!sp.cat || r.category.toLowerCase().includes(sp.cat.toLowerCase()))
    && (!sp.owner || r.owner_id === sp.owner || (sp.owner === "feed" && r.owner === "Feed") || (sp.owner === "members" && Boolean(r.member_author)))
    && (!q || `${r.title} ${r.owner} ${r.member_author ?? ""} ${r.category}`.toLowerCase().includes(q))
    && (!sp.from || (r.updated_at ?? "") >= sp.from)
    && (!sp.to || (r.updated_at ?? "").slice(0, 10) <= sp.to))
    .sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
  const page = Math.max(1, Math.min(500, Number(sp.page) || 1));
  const shown = rows.slice((page - 1) * PER, page * PER);
  const counts = Object.fromEntries(WORKFLOWS.map((w) => [w, articles.filter((a) => a.workflow === w).length])) as Record<Workflow, number>;
  const cats = [...new Set(all.filter((r) => type === "all" || r.kind === type).flatMap((r) => r.category.split(", ")))].filter(Boolean).sort().slice(0, 60);
  const openRow = sp.open ? all.find((r) => `${r.source}:${r.ref}` === sp.open) ?? null : null;
  const upcoming = articles.filter((a) => a.scheduled_for && new Date(a.scheduled_for) > new Date() && a.workflow !== "archived").sort((a, b) => a.scheduled_for!.localeCompare(b.scheduled_for!)).slice(0, 4);
  const calendar = sp.view === "calendar";
  const expanded = sp.expand === "1" && openRow;

  return (
    <>
      <div className="adm-head">
        <div><h1>Content &amp; Media</h1><p>Plan, review and publish stories that connect the diaspora.</p></div>
        <div className="actions">
          <a className="btn-a ghost" href="/manage/content/authors/"><Icon name="users" size={18} /> Authors</a>
          <a className="btn-a wine" href="/manage/content/media/"><Icon name="image" size={18} /> Media library</a>
          <a className="btn-a" href={link(BASE, sp, { new: "1", open: undefined })}>Create content <Icon name="plus" size={18} /></a>
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4">
        {([["published", "Published", "file"], ["draft", "Drafts", "pencil"], ["in_review", "In review", "layers"], ["scheduled", "Scheduled", "calendar"]] as const).map(([w, l, ic]) => (
          <a key={w} className="panel kpi" href={link(BASE, {}, { type: "article", status: w })}><span className="ico"><Icon name={ic} /></span><span><span className="lbl">{l}</span><span className="val">{counts[w]}</span><span className="sub">Articles</span></span></a>
        ))}
      </section>
      <nav className="ptabs" aria-label="Content type">
        {TYPE_TABS.map(([k, l]) => <a key={k} href={link(BASE, { view: sp.view }, { type: k === "all" ? undefined : k })} aria-current={type === k ? "page" : undefined}>{l}</a>)}
      </nav>
      <form className="filters" method="get" style={{ alignItems: "center" }}>
        {type !== "all" && <input type="hidden" name="type" value={type} />}
        {calendar && <input type="hidden" name="view" value="calendar" />}
        <input type="search" name="q" defaultValue={sp.q} placeholder="Search title, author or topic…" aria-label="Search content" />
        <select name="status" defaultValue={sp.status ?? ""} aria-label="Status"><option value="">Status: All statuses</option>{WORKFLOWS.map((w) => <option key={w} value={w}>{WF_LABEL[w]}</option>)}</select>
        <select name="cat" defaultValue={sp.cat ?? ""} aria-label="Category"><option value="">Category: All categories</option>{cats.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <select name="owner" defaultValue={sp.owner ?? ""} aria-label="Owner"><option value="">Any owner</option><option value="members">Member stories (Write for Us)</option><option value="feed">Feeds</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <label className="sr-only" htmlFor="cfrom">Updated from</label><input id="cfrom" type="date" name="from" defaultValue={sp.from} />
        <label className="sr-only" htmlFor="cto">Updated to</label><input id="cto" type="date" name="to" defaultValue={sp.to} />
        <button className="btn-a ghost">Apply</button>
        <span className="seg" role="group" aria-label="View">
          <a href={link(BASE, sp, { view: undefined, cal: undefined, d: undefined })} aria-current={!calendar ? "page" : undefined}><Icon name="list" size={16} /> List</a>
          <a href={link(BASE, sp, { view: "calendar", open: undefined })} aria-current={calendar ? "page" : undefined}><Icon name="calendar" size={16} /> Calendar</a>
        </span>
      </form>

      {type === "movie" ? (
        <section className="panel"><div className="empty"><b>Movie highlights still run on WordPress.</b>The weekly movie data (market and source week) lives in a WordPress option that hasn&apos;t been copied to the new site yet. This tab lists those items once the migration copies it; nothing here is sample data.</div></section>
      ) : calendar ? (
        <Calendar rows={rows.filter((r) => r.kind === "article")} sp={sp} />
      ) : (
        <div className={openRow || sp.new ? (expanded ? "" : "split") : ""}>
          {!expanded && (
            <div className="grid" style={{ gap: 20 }}>
              <section className="panel" data-autoopen>
                <div className="panel-h"><h2>Content library</h2><span className="muted small" style={{ marginLeft: "auto" }}>{feeds.refreshed.news ? `News feed refreshed ${ago(feeds.refreshed.news)}` : "No feed data on this database"}</span></div>
                {shown.length === 0 ? <div className="empty"><b>Nothing matches.</b>{q || sp.status || sp.cat ? "Try clearing the filters." : "Articles and curated feed items appear here."}</div> : (
                  <div className="tbl-wrap"><table className="tbl">
                    <thead><tr><th>Content</th><th>Type</th><th>Owner</th><th>Status</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>{shown.map((r) => {
                      const key = `${r.source}:${r.ref}`;
                      return (
                        <tr key={key} className={sp.open === key ? "sel" : undefined}>
                          <td><span className="cell-media">
                            {r.thumb ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="thumb" src={r.thumb} alt="" loading="lazy" /> : <span className="thumb"><Icon name={KIND_ICON[r.kind]} /></span>}
                            <span><a className="ttl" href={link(BASE, sp, { open: key, ptab: undefined, new: undefined })} dangerouslySetInnerHTML={{ __html: r.title || "(untitled)" }} />
                              <span className="sub">{r.category} · {r.member_author ? <>Member story by <b>{r.member_author}</b></> : r.external ? "External link" : r.kind === "article" ? "Original article" : "Curated"}</span></span></span></td>
                          <td style={{ whiteSpace: "nowrap" }}><Icon name={KIND_ICON[r.kind]} size={16} /> {KIND_LABEL[r.kind]}</td>
                          <td>{r.owner}</td>
                          <td><span className={`pill ${WF_TONE[r.workflow]}`}>{WF_LABEL[r.workflow]}</span></td>
                          <td className="small" style={{ whiteSpace: "nowrap" }}>{r.updated_at ? ago(r.updated_at) : "—"}</td>
                          <td><details className="menu"><summary aria-label={`Actions for ${plain(r.title, 60)}`} className="btn-a ghost sm"><Icon name="dots" size={16} /></summary>
                            <div className="menu-pop right">
                              <a href={link(BASE, sp, { open: key, ptab: undefined })}><Icon name="eye" size={16} /> Preview</a>
                              <a href={link(BASE, sp, { open: key, ptab: "details" })}><Icon name="pencil" size={16} /> {r.editable ? "Edit draft" : "Edit details"}</a>
                              <a href={link(BASE, sp, { open: key, ptab: "revisions" })}><Icon name="history" size={16} /> Revisions &amp; activity</a>
                              {r.href && <a href={r.href} target="_blank" rel="noopener"><Icon name="external" size={16} /> View live</a>}
                              {r.source === "post" && Number(r.ref) < NEW_POST_MIN && <a href={`https://tokunbocentral.com/wp-admin/post.php?post=${r.ref}&action=edit`} target="_blank" rel="noopener"><Icon name="external" size={16} /> Edit in WordPress</a>}
                            </div></details></td>
                        </tr>
                      );
                    })}</tbody>
                  </table></div>
                )}
                <div className="pager"><span>Showing {rows.length ? (page - 1) * PER + 1 : 0}–{Math.min(page * PER, rows.length)} of {rows.length}</span>
                  {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
                  {page * PER < rows.length && <a className="btn-a sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
              </section>
              <section className="panel">
                <div className="panel-h"><h2>Upcoming publishing</h2><a href={link(BASE, {}, { view: "calendar" })}>View calendar →</a></div>
                {upcoming.length === 0 ? <p className="muted">Nothing scheduled or planned ahead.</p> : (
                  <div className="upcoming">{upcoming.map((u) => (
                    <a key={u.ref} className="panel" style={{ textDecoration: "none", color: "inherit" }} href={link(BASE, sp, { open: `post:${u.ref}` })}>
                      <span className="when"><Icon name="calendar" size={14} /> {zonedLabel(u.scheduled_for, u.timezone)}</span>
                      <span className={`pill ${u.workflow === "scheduled" ? "ok" : u.workflow === "in_review" ? "warn" : "muted"}`} style={{ float: "right" }}>{u.workflow === "scheduled" ? "Ready" : u.workflow === "in_review" ? "Review needed" : WF_LABEL[u.workflow]}</span>
                      <b style={{ display: "block", marginTop: 6 }} dangerouslySetInnerHTML={{ __html: u.title }} /><span className="muted small">{u.timezone}</span>
                    </a>
                  ))}</div>
                )}
              </section>
            </div>
          )}
          {sp.new ? <CreatePanel sp={sp} /> : openRow ? <Detail row={openRow} staff={staff} sp={sp} people={people} expanded={Boolean(expanded)} /> : null}
        </div>
      )}
    </>
  );
}

function CreatePanel({ sp }: { sp: SP }) {
  return (
    <aside className="panel drawer" aria-label="Create content">
      <div className="drawer-h"><div><div className="muted small">New article</div><h2>Create content</h2></div><div className="x"><a href={link(BASE, sp, { new: undefined })} data-close aria-label="Close"><Icon name="close" size={18} /></a></div></div>
      <form action={createContent} data-warn>
        <input type="hidden" name="return" value={link(BASE, sp, {})} />
        <div className="field"><label htmlFor="ntitle">Title <span className="req">*</span></label><input id="ntitle" name="title" required minLength={3} maxLength={200} /></div>
        <div className="field"><label htmlFor="nslug">Address (slug)</label><input id="nslug" name="slug" maxLength={80} placeholder="Made from the title if left empty" /></div>
        <div className="field"><label htmlFor="nexcerpt">Excerpt</label><textarea id="nexcerpt" name="excerpt" maxLength={600} /></div>
        <button className="btn-a">Create draft</button>
        <p className="muted small">Creates a draft on the new site. Nothing is public until it is reviewed, approved and published or scheduled. Curated news, music and video links come from the feeds.</p>
      </form>
    </aside>
  );
}

async function Detail({ row, staff, sp, people, expanded }: { row: Row; staff: Staff; sp: SP; people: { id: string; name: string }[]; expanded: boolean }) {
  const key = `${row.source}:${row.ref}`;
  const ptab = ["details", "revisions"].includes(sp.ptab ?? "") ? sp.ptab! : "preview";
  const isPost = row.source === "post";
  const [post] = isPost ? ((await sql`select p.*, m.source_url cover, m.alt cover_alt, u.name author from posts p left join media m on m.wp_id = p.featured_media_wp left join "user" u on u."wpUserId" = p.author_wp_id where p.wp_id = ${row.ref}`) as Record<string, string | number | null>[]) : [null];
  const [e] = (await sql`select e.*, ou.name owner_name, eu.name editor_name from editorial_items e left join "user" ou on ou.id = e.owner_id left join "user" eu on eu.id = e.editor_id where e.source = ${row.source} and e.ref = ${row.ref}`) as Record<string, unknown>[];
  const ed = (e ?? { version: 0, workflow: row.workflow, is_external: row.external, sponsored: false, sponsor_label: "", consent_ref: "", source_url: row.source === "post" ? "" : row.href ?? "", timezone: row.timezone, correction: "" }) as Record<string, unknown>;
  const spotlight = isPost && /spotlight|community voices|reader/i.test(row.category);
  const checks = await publishChecks(row.source, row.ref, { is_external: Boolean(ed.is_external), sponsored: Boolean(ed.sponsored), sponsor_label: String(ed.sponsor_label ?? ""), consent_ref: String(ed.consent_ref ?? ""), needs_consent: spotlight || String(ed.consent_ref ?? "") !== "", has_media: Boolean(post?.featured_media_wp) || /<img\s/i.test(String(post?.content_html ?? "")), source_url: String(ed.source_url || (isPost ? "" : row.href) || "") });
  const missing = missingRequired(checks);
  const canPublish = can(staff, "content.publish");
  const here = link(BASE, sp, {});
  const version = Number(ed.version ?? 0);
  const H = () => <><input type="hidden" name="source" value={row.source} /><input type="hidden" name="ref" value={row.ref} /><input type="hidden" name="return" value={here} /><input type="hidden" name="version" value={version} /></>;
  const prefix = { article: "ART", news: "NEWS", music: "MUS", video: "VID", movie: "MOV" }[row.kind as Kind];
  const wf = row.workflow;
  const isNew = isPost && Number(row.ref) >= NEW_POST_MIN;
  const tz = String(ed.timezone || "America/Chicago");

  return (
    <aside className={`panel ${expanded ? "" : "drawer"}`} aria-label="Selected content">
      <div className="drawer-h">
        <div style={{ minWidth: 0 }}>
          <div className="muted small">{prefix}-{isPost ? row.ref : row.ref.slice(-8)} · {row.kind === "article" ? (isNew ? "Original article (new site)" : "Original article (WordPress)") : `${KIND_LABEL[row.kind]} · ${row.category}`}</div>
          <h2 dangerouslySetInnerHTML={{ __html: row.title || "(untitled)" }} />
          <div className="muted small"><Icon name="user" size={14} /> {row.member_author ? `Member story by ${row.member_author}` : row.owner} · {row.category}</div>
        </div>
        <span className={`pill ${WF_TONE[wf]}`} style={{ marginLeft: "auto" }}>{WF_LABEL[wf]}</span>
        <div className="x">
          <a href={link(BASE, sp, { expand: expanded ? undefined : "1" })} aria-label={expanded ? "Collapse" : "Expand"} title={expanded ? "Back to list" : "Expand"}><Icon name="external" size={16} /></a>
          <a href={link(BASE, sp, { open: undefined, ptab: undefined, expand: undefined, pv: undefined })} data-close aria-label="Close"><Icon name="close" size={18} /></a>
        </div>
      </div>
      <nav className="tabs" aria-label="Item sections">
        <a href={link(BASE, sp, { ptab: undefined })} aria-current={ptab === "preview" ? "page" : undefined}>Preview</a>
        <a href={link(BASE, sp, { ptab: "details" })} aria-current={ptab === "details" ? "page" : undefined}>Details</a>
        <a href={link(BASE, sp, { ptab: "revisions" })} aria-current={ptab === "revisions" ? "page" : undefined}>Revisions</a>
      </nav>

      {ptab === "preview" && (
        <>
          <div className="seg" role="group" aria-label="Preview size" style={{ marginBottom: 10 }}>
            <a href={link(BASE, sp, { pv: undefined })} aria-current={sp.pv !== "mobile" ? "page" : undefined}>Desktop</a>
            <a href={link(BASE, sp, { pv: "mobile" })} aria-current={sp.pv === "mobile" ? "page" : undefined}>Mobile</a>
          </div>
          <div className={sp.pv === "mobile" ? "preview-mobile" : ""}>
            {row.kind === "video" && row.ref.startsWith("yt:") ? (
              <iframe className="cover" src={`https://www.youtube-nocookie.com/embed/${row.ref.slice(3)}`} title={plain(row.title, 80)} allow="encrypted-media" allowFullScreen loading="lazy" style={{ border: 0 }} />
            ) : (post?.cover || row.thumb) ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="cover" src={String(post?.cover ?? row.thumb)} alt={String(post?.cover_alt ?? "")} /> : <div className="cover" />}
            <h2 style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: row.title }} />
            <p>{plain(String(post?.excerpt_html ?? ""), 300) || (isPost ? <span className="muted">No excerpt yet.</span> : <span className="muted">Links out to {row.category}.</span>)}</p>
            <p className="muted small">{isPost ? `${post?.author ?? "Tokunbo Central"} · ${row.category} · ${readingTime(String(post?.content_html ?? ""))} min read` : `Source: ${row.category}`}{ed.sponsored ? ` · ${String(ed.sponsor_label || "Sponsored")}` : ""}</p>
          </div>
          <h3 style={{ marginTop: 12 }}>Publishing checklist</h3>
          <Checklist checks={checks} action={toggleContentCheck} hidden={<H />} />
          <dl className="kv"><dt>Publication</dt><dd>{wf === "scheduled" || row.scheduled_for ? `${wf === "scheduled" ? "Scheduled" : "Planned"} for ${zonedLabel(row.scheduled_for, tz)}` : row.published_at && wf === "published" ? `Published ${day(row.published_at)}` : "Not scheduled"} <span className="muted">· Time zone: {tz}</span></dd></dl>
          <div className="row-actions">
            <a className="btn-a wine" href={link(BASE, sp, { ptab: "details" })}><Icon name="pencil" size={16} /> {isNew ? "Edit draft" : "Edit details"}</a>
            {isPost && <a className="btn-a ghost" href={link(BASE, sp, { ptab: "details" })} aria-disabled={missing.length > 0 || !canPublish ? "true" : undefined}><Icon name="calendar" size={16} /> Schedule</a>}
            {row.href && <a className="btn-a ghost" href={row.href} target="_blank" rel="noopener">View live <Icon name="external" size={14} /></a>}
            <a href={link(BASE, sp, { ptab: "revisions" })} style={{ marginLeft: "auto" }}>View revisions</a>
          </div>
          {missing.length > 0 && <p className="muted small">Complete required checks before scheduling.</p>}
        </>
      )}

      {ptab === "details" && (
        <>
          {isNew ? (
            <form action={saveDraft} data-warn>
              <H />
              <h3>Article text</h3>
              <div className="field"><label htmlFor="dtitle">Title</label><input id="dtitle" name="title" defaultValue={String(post?.title ?? "")} required maxLength={200} /></div>
              <div className="field"><label htmlFor="dslug">Address (slug)</label><input id="dslug" name="slug" defaultValue={String(post?.slug ?? "")} maxLength={80} readOnly={post?.status === "publish"} /><span className="hint">{post?.status === "publish" ? "Locked: the article is live and links point to it." : `Will publish at /${post?.slug}/`}</span></div>
              <div className="field"><label htmlFor="dexcerpt">Excerpt</label><textarea id="dexcerpt" name="excerpt" defaultValue={String(post?.excerpt_html ?? "")} maxLength={600} /></div>
              <div className="field"><label htmlFor="dbody">Body</label><textarea id="dbody" name="body" defaultValue={String(post?.content_raw ?? "")} style={{ minHeight: 260 }} data-draft={`content-${row.ref}`} /><span className="hint">Blank lines separate paragraphs. Simple HTML is kept as written.</span></div>
              <div className="field"><label htmlFor="dnote">Revision note</label><input id="dnote" name="note" maxLength={300} /></div>
              <button className="btn-a">Save draft</button>
            </form>
          ) : isPost ? (
            <p className="banner info small">This article comes from WordPress. Its text is edited in WordPress (a re-import would overwrite changes here). Editorial details below are kept on the new site. <a href={`https://tokunbocentral.com/wp-admin/post.php?post=${row.ref}&action=edit`} target="_blank" rel="noopener">Edit in WordPress</a></p>
          ) : (
            <p className="banner info small">Curated from {row.category}. A feed refresh never overwrites the display title, notes or visibility set here.</p>
          )}
          <hr className="sep" />
          <h3>Workflow</h3>
          <form action={transition} data-warn>
            <H />
            <div className="field"><label htmlFor="treason">Note or reason <span className="muted">(required to request changes or unpublish)</span></label><input id="treason" name="reason" maxLength={1000} /></div>
            {row.member_author && <p className="banner info small"><Icon name="mail" size={16} /><span><b>Member story by {row.member_author}.</b> If you request changes, this note is shown on their Write for Us dashboard and emailed to them, so write it for the author. Approving, scheduling and publishing also email them. Other notes stay staff-only.{String(ed.author_note ?? "") && <> Current note to the author: “{String(ed.author_note)}”</>}</span></p>}
            {isPost && (
              <div className="grid g2" style={{ gap: 10 }}>
                <div className="field"><label htmlFor="twhen">Date and time</label><input id="twhen" type="datetime-local" name="when" defaultValue={utcToZonedInput(row.scheduled_for, tz)} /></div>
                <div className="field"><label htmlFor="ttz">Time zone</label><select id="ttz" name="timezone" defaultValue={tz}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select></div>
              </div>
            )}
            <div className="row-actions">
              {["draft", "changes_requested", "needs_update"].includes(wf) && <button className="btn-a" name="op" value="request_review">Request review</button>}
              {wf === "in_review" && canPublish && <><button className="btn-a" name="op" value="approve">Approve</button><button className="btn-a wine" name="op" value="request_changes">Request changes</button></>}
              {isPost && <button className="btn-a ghost" name="op" value="plan">Save planned date</button>}
              {isPost && ["approved", "scheduled"].includes(wf) && canPublish && <>
                <button className="btn-a" name="op" value="schedule" disabled={missing.length > 0 || !isNew}>Schedule</button>
                <button className="btn-a" name="op" value="publish" disabled={missing.length > 0 || !isNew} data-confirm="Publish this article now? It becomes public within about five minutes.">Publish now</button></>}
              {canPublish && ["published", "scheduled"].includes(wf) && <button className="btn-a ghost" name="op" value="unpublish" data-confirm="Unpublish this item?">Unpublish</button>}
              {canPublish && wf !== "archived" && <button className="btn-a ghost" name="op" value="archive" data-confirm="Archive this item? It is hidden, not deleted, and can be restored.">Archive</button>}
              {canPublish && wf === "archived" && <button className="btn-a ghost" name="op" value="restore">Restore</button>}
              {wf === "published" && <button className="btn-a ghost" name="op" value="needs_update">Needs update</button>}
            </div>
            {!canPublish && <p className="muted small">Approving, scheduling and publishing need the Editor publishing permission.</p>}
            {isPost && !isNew && <p className="muted small">WordPress articles keep WordPress&apos;s own schedule and publishing until the domain moves; review, checklist and details work here now.</p>}
            {missing.length > 0 && <p className="small t-warn">Publishing and scheduling unlock when the required checks are complete: {missing.map((m) => m.label).join("; ")}.</p>}
          </form>
          <hr className="sep" />
          <h3>Details</h3>
          <form action={saveDetails} data-warn>
            <H />
            {!isPost && <div className="field"><label htmlFor="xtitle">Display title</label><input id="xtitle" name="display_title" defaultValue={row.title} maxLength={200} /><span className="hint">Shown instead of the feed&apos;s title; refreshes keep it.</span></div>}
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="xowner">Owner</label><select id="xowner" name="owner_id" defaultValue={String(ed.owner_id ?? "")}><option value="">—</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
              <div className="field"><label htmlFor="xeditor">Assigned editor</label><select id="xeditor" name="editor_id" defaultValue={String(ed.editor_id ?? "")}><option value="">—</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            </div>
            <div className="field"><label htmlFor="xsrc">Source URL</label><input id="xsrc" name="source_url" type="url" defaultValue={String(ed.source_url || (isPost ? "" : row.href) || "")} /></div>
            <div className="field"><label htmlFor="xattr">Attribution</label><input id="xattr" name="attribution" defaultValue={String(ed.attribution ?? "")} maxLength={300} placeholder="e.g. Photo: Ada O. / Reporting: BBC News Africa" /></div>
            <label className="small" style={{ display: "flex", gap: 8, margin: "4px 0 10px" }}><input type="checkbox" name="is_external" defaultChecked={Boolean(ed.is_external)} /> External (curated link, not original reporting)</label>
            <div className="field"><label htmlFor="xrights">Rights and consent notes</label><input id="xrights" name="rights_note" defaultValue={String(ed.rights_note ?? "")} maxLength={600} /></div>
            <div className="field"><label htmlFor="xconsent">Consent record</label><input id="xconsent" name="consent_ref" defaultValue={String(ed.consent_ref ?? "")} maxLength={300} placeholder="e.g. Story submission #12, notice sent Dec 2" /></div>
            <label className="small" style={{ display: "flex", gap: 8, margin: "4px 0 6px" }}><input type="checkbox" name="sponsored" defaultChecked={Boolean(ed.sponsored)} /> Sponsored content</label>
            <div className="field"><label htmlFor="xslabel">Sponsor disclosure</label><input id="xslabel" name="sponsor_label" defaultValue={String(ed.sponsor_label ?? "")} maxLength={120} placeholder="Sponsored by …" /></div>
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="xseo">SEO title</label><input id="xseo" name="seo_title" defaultValue={String(ed.seo_title ?? "")} maxLength={120} /></div>
              <div className="field"><label htmlFor="xsocial">Social preview title</label><input id="xsocial" name="social_title" defaultValue={String(ed.social_title ?? "")} maxLength={120} /></div>
            </div>
            <div className="field"><label htmlFor="xseod">SEO description</label><textarea id="xseod" name="seo_description" defaultValue={String(ed.seo_description ?? "")} maxLength={300} style={{ minHeight: 60 }} /></div>
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="field"><label htmlFor="xtz">Time zone</label><select id="xtz" name="timezone" defaultValue={tz}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select></div>
              <div className="field"><label htmlFor="xreview">Review or expiry date</label><input id="xreview" type="date" name="review_by" defaultValue={ed.review_by ? iso(ed.review_by)!.slice(0, 10) : ""} /></div>
            </div>
            <button className="btn-a ghost">Save details</button>
            <p className="muted small">Slug changes for WordPress articles happen in WordPress. SEO and social fields are stored here and used once articles render from the new site&apos;s editor.</p>
          </form>
        </>
      )}

      {ptab === "revisions" && (
        <>
          {isPost ? <Revisions postId={row.ref} canRestore={isNew} hidden={<H />} /> : <p className="muted small">Feed items have no text revisions. Changes to their display title and visibility are in the activity below.</p>}
          {wf === "published" && canPublish && (
            <form action={recordCorrection} style={{ marginTop: 12 }}>
              <H />
              <div className="field"><label htmlFor="corr">Record a correction</label><textarea id="corr" name="correction" required minLength={5} maxLength={1000} placeholder="What was wrong, and what it says now" style={{ minHeight: 60 }} /></div>
              <button className="btn-a ghost sm">Record correction</button>
            </form>
          )}
          {String(ed.correction ?? "") && <><h3 style={{ marginTop: 12 }}>Corrections</h3><div className="quote">{String(ed.correction)}</div></>}
          <h3 style={{ marginTop: 14 }}>Activity</h3>
          <RecordTimeline type="content" id={key} />
        </>
      )}
    </aside>
  );
}

async function Revisions({ postId, canRestore, hidden }: { postId: string; canRestore: boolean; hidden: React.ReactNode }) {
  const revs = (await sql`select r.id, r.kind, r.title, r.note, r.saved_at, u.name from content_revisions r left join "user" u on u.id = r.saved_by where r.post_wp_id = ${postId} order by r.saved_at desc limit 30`) as { id: number; kind: string; title: string; note: string; saved_at: string; name: string | null }[];
  if (!revs.length) return <p className="muted small">No revisions recorded on the new site yet. WordPress keeps its own revision history for imported articles.</p>;
  return (
    <ul className="timeline">{revs.map((r) => (
      <li key={r.id}><b>{r.name ?? "Staff"}</b> · {r.kind === "correction" ? "Correction" : r.kind === "restore" ? "Restored" : "Saved"} “<span dangerouslySetInnerHTML={{ __html: r.title }} />”{r.note ? ` · ${r.note}` : ""}
        <span className="muted">{when(r.saved_at)}</span>
        {canRestore && r.kind !== "correction" && <form action={restoreRevision} style={{ marginTop: 4 }}>{hidden}<input type="hidden" name="revision" value={r.id} /><button className="btn-a ghost sm" data-confirm="Restore this revision as the current text?">Restore this version</button></form>}
      </li>
    ))}</ul>
  );
}

function Calendar({ rows, sp }: { rows: Row[]; sp: SP }) {
  const zone = "America/Chicago";
  const today = zonedDay(new Date(), zone);
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") ? sp.d! : today;
  const week = sp.cal === "week";
  const a = new Date(`${anchor}T12:00:00Z`);
  let start: Date; let days: number;
  if (week) { start = new Date(a); start.setUTCDate(a.getUTCDate() - ((a.getUTCDay() + 6) % 7)); days = 7; }
  else { const first = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 1, 12)); start = new Date(first); start.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7)); days = 42; }
  const cells = Array.from({ length: days }, (_, i) => { const d = new Date(start); d.setUTCDate(start.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const month = a.getUTCMonth();
  const shift = (n: number) => { const d = new Date(a); if (week) d.setUTCDate(d.getUTCDate() + 7 * n); else d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  const items = rows.map((r) => ({ r, at: r.scheduled_for ?? (r.workflow === "published" ? r.published_at : null) })).filter((x) => x.at);
  return (
    <section className="panel">
      <div className="panel-h" style={{ alignItems: "center", flexWrap: "wrap" }}>
        <h2>{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(a)}{week ? " · week view" : ""}</h2>
        <span className="seg" style={{ marginLeft: "auto" }}>
          <a href={link(BASE, sp, { cal: undefined })} aria-current={!week ? "page" : undefined}>Month</a>
          <a href={link(BASE, sp, { cal: "week" })} aria-current={week ? "page" : undefined}>Week</a>
        </span>
        <a className="btn-a ghost sm" href={link(BASE, sp, { d: shift(-1) })}>Previous</a>
        <a className="btn-a ghost sm" href={link(BASE, sp, { d: undefined })}>Today</a>
        <a className="btn-a ghost sm" href={link(BASE, sp, { d: shift(1) })}>Next</a>
      </div>
      <p className="muted small">Days in America/Chicago. Solid = confirmed scheduled; dashed = planned draft; green = published. Each item shows its own time zone.</p>
      <div className="cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="dow">{d}</div>)}
        {cells.map((c) => {
          const evs = items.filter((x) => zonedDay(x.at!, zone) === c);
          return (
            <div key={c} className={`day${!week && new Date(`${c}T12:00:00Z`).getUTCMonth() !== month ? " out" : ""}${c === today ? " today" : ""}`}>
              <b>{Number(c.slice(8))}</b>
              {evs.map(({ r, at }) => (
                <a key={r.ref} className={`ev ${r.workflow === "scheduled" ? "" : r.workflow === "published" ? "pub" : "planned"}`} href={link(BASE, { type: "article" }, { open: `post:${r.ref}` })} title={`${plain(r.title, 80)} · ${WF_LABEL[r.workflow]} · ${r.owner} · ${zonedLabel(at, r.timezone)} ${r.timezone}`}>
                  {zonedLabel(at, r.timezone).split(" · ")[1]} <span dangerouslySetInnerHTML={{ __html: r.title }} />
                </a>
              ))}
            </div>
          );
        })}
      </div>
      <p className="muted small" style={{ marginTop: 8 }}>To move a scheduled item, open it and change its date under Details → Workflow. The new time is checked against your permission and saved as the real schedule.</p>
    </section>
  );
}
