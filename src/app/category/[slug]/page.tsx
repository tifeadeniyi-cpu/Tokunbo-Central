import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { listPosts, stripTags } from "@/lib/content";
import { PostGrid, Pager } from "@/components/Cards";
import { categorySeo } from "@/lib/seo";
import { catPanelHtml, TCDZ_PANEL_JS } from "@/lib/article/dz";
import { TCDZ_CSS, TCDZ_JS } from "@/lib/article/assets";

async function getCategory(slug: string) {
  const r = (await sql`select name, description from terms where taxonomy = 'category' and slug = ${slug}`) as { name: string; description: string }[];
  return r[0] ?? null;
}

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const c = await getCategory(slug);
  if (!c) return {};
  const seo = categorySeo(stripTags(c.name), stripTags(c.description || ""), page);
  const canonical = page > 1 ? `/category/${slug}/?page=${page}` : `/category/${slug}/`;
  return { title: { absolute: seo.title }, description: seo.description, alternates: { canonical }, openGraph: { title: seo.title, description: seo.description, url: canonical } };
}

export default async function Category({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const c = await getCategory(slug);
  if (!c) notFound();
  const { rows, total, size } = await listPosts({ category: slug, page });
  const dz = page === 1 ? await catPanelHtml(slug, c.name, rows).catch(() => "") : "";
  return (
    <div className="wrap">
      <p className="crumbs"><a href="/">Home</a> / <a href="/blog/">Blog</a></p>
      <h1 dangerouslySetInnerHTML={{ __html: c.name }} />
      {c.description && <p className="lead">{stripTags(c.description)}</p>}
      {rows.length ? <PostGrid rows={rows} /> : <p>No posts here yet.</p>}
      <Pager base={`/category/${slug}/`} params={{}} page={page} total={total} size={size} />
      {dz ? <div className="tcdz-wrap">
        <style dangerouslySetInnerHTML={{ __html: TCDZ_CSS }} />
        <div dangerouslySetInnerHTML={{ __html: dz }} />
        <script dangerouslySetInnerHTML={{ __html: `window.TCDZ=${JSON.stringify({ ajax: "/api/dz/", nonce: "", in: false, signin: `/sign-in/?redirect_to=${encodeURIComponent(`/category/${slug}/`)}` })};${TCDZ_JS}\n${TCDZ_PANEL_JS}` }} />
      </div> : null}
    </div>
  );
}
