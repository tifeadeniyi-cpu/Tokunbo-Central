import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { day, plain } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";

export const metadata: Metadata = { title: "Editorial & Media" };
type SP = { tab?: string; q?: string; page?: string };
const PER = 30;

export default async function Editorial({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCap("content.edit", "/manage/editorial/");
  const sp = await searchParams;
  const tab = ["articles", "scheduled", "media", "news", "music", "videos", "movies"].includes(sp.tab ?? "") ? sp.tab! : "articles";
  const q = (sp.q ?? "").slice(0, 80);
  const page = pageNum(sp.page);
  const [c] = (await sql`select count(*) filter (where status = 'publish')::int live, count(*) filter (where status = 'future')::int scheduled, (select count(*)::int from media) media,
    max(published_at) filter (where status = 'publish') latest from posts`) as { live: number; scheduled: number; media: number; latest: string }[];
  const posts = ["articles", "scheduled"].includes(tab) ? ((await sql`select p.wp_id, p.title, p.path, p.status, p.published_at, p.modified_at, p.excerpt_html,
      (select string_agg(t.name, ', ') from post_terms pt join terms t on t.wp_id = pt.term_wp_id and t.taxonomy = pt.taxonomy where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category') cats
    from posts p where p.status = ${tab === "scheduled" ? "future" : "publish"} and (${q} = '' or p.title ilike ${"%" + q + "%"})
    order by p.published_at ${tab === "scheduled" ? sql`asc` : sql`desc`} limit ${PER + 1} offset ${(page - 1) * PER}`) as { wp_id: number; title: string; path: string; status: string; published_at: string; modified_at: string; excerpt_html: string; cats: string | null }[]) : [];
  const media = tab === "media" ? ((await sql`select wp_id, title, source_url, blob_url, mime_type, alt, uploaded_at from media order by uploaded_at desc nulls last limit 60`) as { wp_id: number; title: string; source_url: string; blob_url: string | null; mime_type: string; alt: string; uploaded_at: string }[]) : [];
  return (
    <>
      <div className="adm-head"><div><h1>Editorial &amp; Media</h1><p>Stories, scheduled posts and the media library, read from the new site&apos;s copy of WordPress content.</p></div></div>
      <div className="banner"><Icon name="file" /> Writing and editing posts still happens in WordPress; the new site re-imports them. Each row links to the live page and to its WordPress editor.</div>
      <section className="grid g4">
        <div className="panel kpi"><span className="ico"><Icon name="file" /></span><span><span className="lbl">Published articles</span><span className="val">{c!.live}</span><span className="sub">Latest {day(c!.latest)}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="calendar" /></span><span><span className="lbl">Scheduled</span><span className="val">{c!.scheduled}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="image" /></span><span><span className="lbl">Media items</span><span className="val">{c!.media}</span></span></div>
        <a className="panel kpi" href="/manage/stories/"><span className="ico"><Icon name="inbox" /></span><span><span className="lbl">Reader submissions</span><span className="val">→</span><span className="sub">Stories &amp; Submissions</span></span></a>
      </section>
      <section className="panel">
        <nav className="tabs">{[["articles", "Articles"], ["scheduled", "Calendar"], ["media", "Media library"], ["news", "News links"], ["music", "Music"], ["videos", "Videos"], ["movies", "Movies"]].map(([k, l]) => (
          <a key={k} href={link("/manage/editorial/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
        {["articles", "scheduled"].includes(tab) ? (
          <>
            <form className="filters" method="get"><input type="hidden" name="tab" value={tab} /><input type="search" name="q" defaultValue={q} placeholder="Search titles" aria-label="Search articles" /><button className="btn-a ghost">Search</button></form>
            {posts.length === 0 ? <div className="empty"><b>Nothing {tab === "scheduled" ? "scheduled" : "found"}.</b></div> : (
              <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Article</th><th>Category</th><th>{tab === "scheduled" ? "Goes live" : "Published"}</th><th></th></tr></thead>
                <tbody>{posts.slice(0, PER).map((p) => (
                  <tr key={p.wp_id}><td><span className="ttl" dangerouslySetInnerHTML={{ __html: p.title }} /><span className="sub">{plain(p.excerpt_html, 110)}</span></td><td>{p.cats ?? "—"}</td><td>{day(p.published_at)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{p.status === "publish" && <a href={p.path} target="_blank" rel="noopener">View</a>} · <a href={`https://tokunbocentral.com/wp-admin/post.php?post=${p.wp_id}&action=edit`} target="_blank" rel="noopener">Edit in WordPress</a></td></tr>
                ))}</tbody></table></div>
            )}
            <div className="pager"><span>Page {page}</span>{page > 1 && <a className="btn-a ghost sm" href={link("/manage/editorial/", sp, { page: String(page - 1) })}>Previous</a>}{posts.length > PER && <a className="btn-a wine sm" href={link("/manage/editorial/", sp, { page: String(page + 1) })}>Next</a>}</div>
          </>
        ) : tab === "media" ? (
          <div className="grid g4" style={{ gap: 12 }}>{media.map((m) => (
            <figure key={m.wp_id} className="panel" style={{ margin: 0, padding: 8 }}>
              {m.mime_type?.startsWith("image/") ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.blob_url ?? m.source_url} alt={m.alt} loading="lazy" style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 8 }} /> : <div className="empty">{m.mime_type}</div>}
              <figcaption className="small" style={{ marginTop: 6 }}>{m.title || `#${m.wp_id}`}{!m.alt && <span className="pill warn" style={{ marginLeft: 4 }}>No alt text</span>}<span className="sub" style={{ display: "block", color: "var(--a-muted)" }}>{m.blob_url ? "Copied to new storage" : "Still served from WordPress"}</span></figcaption>
            </figure>
          ))}</div>
        ) : (
          <div className="empty"><b>{{ news: "News links", music: "Music", videos: "Videos", movies: "Movies" }[tab]} come from feeds.</b>
            {tab === "movies" ? "Movie highlights still run on WordPress." : "The migration thread now builds these feeds on the new app (see Command Center for freshness). Curated overrides that a refresh can't overwrite are a later step."}</div>
        )}
      </section>
    </>
  );
}
