import { notFound } from "next/navigation";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/staff";
import { stripTags } from "@/lib/content";
import { breadcrumbLd, ld, trimDesc } from "@/lib/seo";
import { displayName, fmtDate, getTopic, listTopics, tagLabel, topicPath, typeOf } from "@/lib/forum";
import { ForumReply } from "@/components/ForumReply";
import { hidePost, markAnswer, votePost } from "@/app/community/actions";

// Rendered per request so members see their own controls (best answer, votes); content comes straight from the database.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const t = await getTopic((await params).id);
  if (!t) return {};
  const first = t.posts.find((p) => p.is_first);
  const path = topicPath(t);
  const description = trimDesc(stripTags(first?.body ?? t.title));
  return {
    title: { absolute: `${t.title} – ${t.forum_title} – Tokunbo Central Community` },
    description,
    alternates: { canonical: path },
    openGraph: { type: "article", title: t.title, description, url: path },
  };
}

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [t, session] = await Promise.all([getTopic(id), auth.api.getSession({ headers: await headers() })]);
  if (!t) notFound();
  const me = session?.user.id ?? null;
  const staff = STAFF_ROLES.has((session?.user as { role?: string } | undefined)?.role ?? "");
  const canMark = Boolean(me && (me === t.user_id || staff));
  const path = topicPath(t);
  const first = t.posts.find((p) => p.is_first);
  const replies = t.posts.filter((p) => !p.is_first);
  const answer = replies.find((p) => p.is_answer);
  const ordered = answer ? [answer, ...replies.filter((p) => p !== answer)] : replies;
  const related = await listTopics({ forumId: t.forum_id, excludeId: t.id, sort: "active", limit: 5 });
  const type = typeOf(t.tags);
  const shownTags = t.tags.filter((x) => !["question", "discussion", "announcement", "tips"].includes(x));
  const qa = type === "question" ? {
    "@context": "https://schema.org", "@type": "QAPage",
    mainEntity: {
      "@type": "Question", name: t.title, text: trimDesc(stripTags(first?.body ?? ""), 500), answerCount: replies.length, dateCreated: t.created_at,
      author: { "@type": "Person", name: displayName(t.author) },
      ...(answer ? { acceptedAnswer: { "@type": "Answer", text: trimDesc(stripTags(answer.body), 500), dateCreated: answer.created_at, upvoteCount: answer.score, url: `https://tokunbocentral.com${path}#post-${answer.id}`, author: { "@type": "Person", name: displayName(answer.author) } } } : {}),
      suggestedAnswer: replies.filter((p) => !p.is_answer).slice(0, 10).map((p) => ({ "@type": "Answer", text: trimDesc(stripTags(p.body), 500), dateCreated: p.created_at, upvoteCount: p.score, url: `https://tokunbocentral.com${path}#post-${p.id}`, author: { "@type": "Person", name: displayName(p.author) } })),
    },
  } : { "@context": "https://schema.org", "@type": "DiscussionForumPosting", headline: t.title, text: trimDesc(stripTags(first?.body ?? ""), 500), datePublished: t.created_at, url: `https://tokunbocentral.com${path}`, author: { "@type": "Person", name: displayName(t.author) }, commentCount: replies.length };

  const Post = ({ p }: { p: (typeof t.posts)[number] }) => (
    <article className={`forum-post${p.is_answer ? " best" : ""}`} id={`post-${p.id}`}>
      <p className="meta"><b>{displayName(p.author)}</b>{p.user_id && p.user_id === t.user_id && <span className="chip">OP</span>} · {fmtDate(p.created_at)}{p.is_answer && <span className="chip ok">Best answer</span>}</p>
      <div className="content" dangerouslySetInnerHTML={{ __html: p.body }} />
      <div className="post-actions">
        {me ? (
          <form action={votePost} className="inline">
            <input type="hidden" name="post" value={p.id} />
            <button name="vote" value="1" aria-label="Vote up">▲</button> <b>{p.score}</b> <button name="vote" value="-1" aria-label="Vote down">▼</button>
          </form>
        ) : <span className="meta">{p.score} votes</span>}
        {canMark && !p.is_first && (
          <form action={markAnswer} className="inline"><input type="hidden" name="post" value={p.id} /><button>{p.is_answer ? "Unmark best answer" : "Mark as best answer"}</button></form>
        )}
        {staff && (
          <form action={hidePost} className="inline"><input type="hidden" name="post" value={p.id} /><button>{p.is_first ? "Hide conversation" : "Hide reply"}</button></form>
        )}
        <a href={`#post-${p.id}`}>Copy link</a>
      </div>
    </article>
  );

  return (
    <div className="wrap community topic">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(qa) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbLd([["Community", "/community/"], [t.forum_title, `/community/${t.forum_slug}/`], [t.title, path]])) }} />
      <p className="crumbs"><a href="/community/">Community</a> / <a href={`/community/${t.forum_slug}/`}>{t.forum_title}</a></p>
      <div className="topic-layout">
        <div>
          <p className="eyebrow">{t.forum_title}{t.solved && <> · Answered</>}{t.closed && <> · Closed</>}</p>
          <h1>{t.title}</h1>
          <p className="meta"><b>{displayName(t.author)}</b> <span className="chip">OP</span> · {fmtDate(t.created_at)} · {t.views.toLocaleString()} views · {replies.length} {replies.length === 1 ? "reply" : "replies"}</p>
          {first && <Post p={first} />}
          {shownTags.length > 0 && <p className="tags">{shownTags.map((x) => <a key={x} className="chip" href={`/community/?tag=${encodeURIComponent(x)}`}>{tagLabel(x)}</a>)}</p>}
          <h2>{replies.length} {replies.length === 1 ? "Reply" : "Replies"}</h2>
          {ordered.map((p) => <Post key={p.id} p={p} />)}
          <ForumReply topicId={t.id} path={path} closed={t.closed} />
        </div>
        <aside className="topic-side">
          <h3>Topic information</h3>
          <dl>
            <dt>Posted by</dt><dd>{displayName(t.author)}</dd>
            <dt>Posted on</dt><dd>{fmtDate(t.created_at)}</dd>
            <dt>Category</dt><dd><a href={`/community/${t.forum_slug}/`}>{t.forum_title}</a></dd>
            <dt>Replies</dt><dd>{replies.length}</dd>
            <dt>Views</dt><dd>{t.views.toLocaleString()}</dd>
          </dl>
          {related.rows.length > 0 && (
            <>
              <h3>Related conversations</h3>
              <ul>{related.rows.map((r) => <li key={r.id}><a href={topicPath(r)}>{r.title}</a> <span className="meta">{r.replies} {r.replies === 1 ? "reply" : "replies"}</span></li>)}</ul>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
