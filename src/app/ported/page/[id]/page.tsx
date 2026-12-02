import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { CUSTOM_PAGES, renderCustomPage } from "@/lib/custom-pages";
import { ld } from "@/lib/seo";

export const revalidate = 300;

async function getPage(id: string) {
  if (!CUSTOM_PAGES[id]) return null;
  const r = (await sql`select path, content_raw from pages where wp_id = ${id} and status = 'publish'`) as { path: string; content_raw: string }[];
  return r[0] ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await getPage(id);
  const meta = CUSTOM_PAGES[id];
  if (!p || !meta) return {};
  return {
    title: { absolute: meta.title }, description: meta.description, alternates: { canonical: p.path },
    openGraph: { type: "website", title: meta.title, description: meta.description, url: p.path, images: meta.image ? [meta.image] : undefined },
  };
}

export default async function CustomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPage(id);
  if (!p) notFound();
  const html = await renderCustomPage(p.content_raw);
  const json = CUSTOM_PAGES[id]?.jsonLd?.();
  return (
    <div className="wrap custom-page">
      {json && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(json) }} />}
      {/* Written by the site team in WordPress; its inline scripts run on page load. */}
      <div className="entry-content" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
