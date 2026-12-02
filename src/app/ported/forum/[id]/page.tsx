import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getForum, listForums, listTopics } from "@/lib/forum";
import { ForumNav, TopicFeed, feedParams } from "@/components/Forum";
import { breadcrumbLd, ld, trimDesc } from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const f = await getForum((await params).id);
  if (!f) return {};
  const path = `/community/${f.slug}/`;
  return { title: { absolute: `${f.title} – Tokunbo Central Community` }, description: trimDesc(f.description), alternates: { canonical: path } };
}

export default async function ForumPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string; sort?: string; page?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const forum = await getForum(id);
  if (!forum) notFound();
  const f = feedParams(sp);
  const base = `/community/${forum.slug}/`;
  const [forums, { rows, total }] = await Promise.all([listForums(), listTopics({ ...f, type: f.type || undefined, forumId: id })]);
  return (
    <div className="wrap community">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbLd([["Home", "/"], ["Community", "/community/"], [forum.title, base]])) }} />
      <p className="crumbs"><a href="/">Home</a> / <a href="/community/">Community</a></p>
      <h1>{forum.title}</h1>
      <div className="lead" dangerouslySetInnerHTML={{ __html: forum.description }} />
      <p><a className="btn" href={`/community/new/?forum=${forum.slug}`}>Ask a question</a></p>
      <ForumNav forums={forums} current={forum.slug} />
      <TopicFeed base={base} rows={rows} total={total} page={f.page} type={f.type} sort={f.sort} />
    </div>
  );
}
