import { displayName, FORUM_PAGE, SORTS, tagLabel, timeAgo, topicPath, typeOf, type Forum, type Sort, type TopicRow } from "@/lib/forum";
import { Pager } from "@/components/Cards";

export function ForumNav({ forums, current }: { forums: Pick<Forum, "slug" | "title">[]; current?: string }) {
  return (
    <nav className="forum-cats" aria-label="Community categories">
      <a href="/community/" aria-current={current === "" ? "page" : undefined}>Community home</a>
      <a href="/community/recent/" aria-current={current === "recent" ? "page" : undefined}>Recent posts</a>
      {forums.map((f) => <a key={f.slug} href={`/community/${f.slug}/`} aria-current={current === f.slug ? "page" : undefined}>{f.title}</a>)}
    </nav>
  );
}

export function TopicList({ rows }: { rows: TopicRow[] }) {
  if (!rows.length) return <p>No conversations here yet. Start the first one.</p>;
  return (
    <ul className="topic-list">
      {rows.map((t) => {
        const place = t.tags.filter((x) => /[A-Z]/.test(x));
        return (
          <li key={t.id}>
            <p className="meta"><b>{displayName(t.author)}</b> · {timeAgo(t.created_at)} · in <a href={`/community/${t.forum_slug}/`}>{t.forum_title}</a></p>
            <h3>
              {t.sticky && <span className="chip">Pinned</span>} {t.solved && <span className="chip ok">Answered</span>}{" "}
              <a href={topicPath(t)}>{t.title}</a>
            </h3>
            {t.excerpt && <p>{t.excerpt.length > 180 ? t.excerpt.slice(0, 180).replace(/\s+\S*$/, "") + "…" : t.excerpt}</p>}
            <p className="meta">
              <span className="chip">{tagLabel(typeOf(t.tags))}</span>{place.map((p) => <span key={p} className="chip">{p}</span>)}{" "}
              {t.replies} {t.replies === 1 ? "reply" : "replies"} · {t.views.toLocaleString()} views
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Type tabs, sort menu, list and pager shared by the community home, recent posts and each category. */
export function TopicFeed({ base, rows, total, page, type, sort, extra = {} }: {
  base: string; rows: TopicRow[]; total: number; page: number; type: string; sort: Sort; extra?: Record<string, string>;
}) {
  const href = (p: Record<string, string>) => {
    const q = new URLSearchParams(Object.entries({ ...extra, type, sort: sort === "new" ? "" : sort, ...p }).filter(([, v]) => v));
    return q.toString() ? `${base}?${q}` : base;
  };
  return (
    <>
      <div className="feed-bar">
        <nav className="feed-tabs" aria-label="Post type">
          {[["", "All posts"], ["question", "Questions"], ["discussion", "Discussions"], ["announcement", "Announcements"], ["tips", "Tips & Guides"]].map(([k, l]) => (
            <a key={k} href={href({ type: k! })} aria-current={type === k ? "page" : undefined}>{l}</a>
          ))}
        </nav>
        <form method="get" action={base}>
          {Object.entries({ ...extra, type }).filter(([, v]) => v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <select name="sort" defaultValue={sort} aria-label="Sort posts">
            {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>{" "}
          <button type="submit">Sort</button>
        </form>
      </div>
      <TopicList rows={rows} />
      <Pager base={base} params={{ ...extra, type, sort: sort === "new" ? "" : sort }} page={page} total={total} size={FORUM_PAGE} />
    </>
  );
}

export function feedParams(sp: { type?: string; sort?: string; page?: string }) {
  const type = ["question", "discussion", "announcement", "tips"].includes(sp.type ?? "") ? sp.type! : "";
  const sort = (SORTS.map(([k]) => k) as string[]).includes(sp.sort ?? "") ? (sp.sort as Sort) : "new";
  return { type, sort, page: Math.max(1, Math.min(500, Number(sp.page) || 1)) };
}
