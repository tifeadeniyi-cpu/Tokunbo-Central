import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { listPosts, stripTags } from "@/lib/content";
import { PostGrid, Pager } from "@/components/Cards";

async function getCategory(slug: string) {
  const r = (await sql`select name, description from terms where taxonomy = 'category' and slug = ${slug}`) as { name: string; description: string }[];
  return r[0] ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCategory(slug);
  if (!c) return {};
  return { title: stripTags(c.name), description: stripTags(c.description || "") || undefined, alternates: { canonical: `/category/${slug}/` } };
}

export default async function Category({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const c = await getCategory(slug);
  if (!c) notFound();
  const { rows, total, size } = await listPosts({ category: slug, page });
  return (
    <div className="wrap">
      <p className="crumbs"><a href="/">Home</a> / <a href="/blog/">Blog</a></p>
      <h1 dangerouslySetInnerHTML={{ __html: c.name }} />
      {c.description && <p className="lead">{stripTags(c.description)}</p>}
      {rows.length ? <PostGrid rows={rows} /> : <p>No posts here yet.</p>}
      <Pager base={`/category/${slug}/`} params={{}} page={page} total={total} size={size} />
    </div>
  );
}
