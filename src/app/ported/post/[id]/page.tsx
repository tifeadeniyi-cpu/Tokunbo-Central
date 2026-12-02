import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPost, blocksToHtml, stripTags } from "@/lib/content";
import { sql } from "@/lib/db";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await getPost((await params).id);
  if (!p) return {};
  const description = stripTags(p.excerpt_html).slice(0, 160);
  return {
    title: stripTags(p.title),
    description,
    alternates: { canonical: p.path },
    openGraph: { type: "article", title: stripTags(p.title), description, url: p.path, images: p.featured ? [p.featured] : undefined },
  };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await getPost((await params).id);
  if (!p) notFound();
  const raw = ((await sql`select content_raw from posts where wp_id = ${p.wp_id}`) as { content_raw: string }[])[0]?.content_raw ?? "";
  const date = p.published_at ? new Date(p.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  const cat = p.categories.find((c) => c.slug !== "uncategorized");
  return (
    <article className="article">
      <p className="crumbs"><a href="/">Home</a> / <a href="/blog/">Blog</a>{cat ? <> / <a href={`/category/${cat.slug}/`}>{cat.name}</a></> : null}</p>
      {cat && <p className="eyebrow">{cat.name}</p>}
      <h1 dangerouslySetInnerHTML={{ __html: p.title }} />
      <p className="meta">{date}</p>
      {p.featured && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hero-img" src={p.featured.replace(/^https?:\/\/(?:www\.)?tokunbocentral\.com/, "")} alt={p.featured_alt ?? ""} />
      )}
      <div className="content" dangerouslySetInnerHTML={{ __html: blocksToHtml(raw) }} />
    </article>
  );
}
