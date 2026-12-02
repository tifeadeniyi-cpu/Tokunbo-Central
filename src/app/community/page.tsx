import type { Metadata } from "next";
import { listForums, listTopics, tagLabel } from "@/lib/forum";
import { ForumNav, TopicFeed, feedParams } from "@/components/Forum";

export const revalidate = 60;
export const metadata: Metadata = {
  title: { absolute: "Community Forum for Africans Abroad" },
  description: "Your People. Your Questions. Your Community. Ask questions, share experiences and connect with Africans around the world.",
  alternates: { canonical: "/community/" },
};

type SP = { type?: string; sort?: string; page?: string; wpfin?: string; wpfs?: string; tag?: string };

export default async function CommunityHome({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = feedParams(sp);
  // Old wpForo tag links look like /community/?wpfin=tag&wpfs=food.
  const tag = (sp.tag ?? (sp.wpfin === "tag" ? sp.wpfs : "") ?? "").slice(0, 60);
  const [forums, { rows, total }] = await Promise.all([listForums(), listTopics({ ...f, type: f.type || undefined, tag: tag || undefined })]);
  return (
    <div className="wrap community">
      <section className="forum-hero">
        <p className="eyebrow">Discuss · Ask · Share · Learn</p>
        <h1>Tokunbo Community</h1>
        <p className="lead">Your People. Your Questions. Your Community.</p>
        <p><a className="btn" href="/community/new/" id="ask">Ask a question</a> <a className="btn ghost" href="/community/new/?type=discussion">Start a discussion</a></p>
      </section>
      <ForumNav forums={forums} current="" />
      <h2>Categories</h2>
      <div className="forum-grid">
        {forums.map((x) => (
          <a key={x.id} href={`/community/${x.slug}/`}>
            <strong>{x.title}</strong>
            <span dangerouslySetInnerHTML={{ __html: x.description }} />
            <small>{x.topics} topics · {x.posts} posts</small>
          </a>
        ))}
      </div>
      <h2>{tag ? `Tagged “${tagLabel(tag)}”` : "All conversations"}</h2>
      {tag && <p><a href="/community/">Clear tag</a></p>}
      <TopicFeed base="/community/" rows={rows} total={total} page={f.page} type={f.type} sort={f.sort} extra={{ tag }} />
    </div>
  );
}
