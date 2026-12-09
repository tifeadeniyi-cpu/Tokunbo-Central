import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ContactForm } from "@/components/ContactForm";
import { BeehiivForm } from "@/components/BeehiivForm";
import { SiteForm } from "@/components/SiteForm";
import { TokenBlock } from "@/components/TokenBlock";
import { getSiteForm, PAID_FORMS } from "@/lib/site-forms";
import { payReady } from "@/lib/pay";
import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { CUSTOM_PAGES, renderCustomPage } from "@/lib/custom-pages";
import { SIMPLE_PAGE_IDS } from "@/lib/custom-page-ids";
import { blocksToHtml, stripTags } from "@/lib/content";
import { ld, trimDesc } from "@/lib/seo";

export const revalidate = 300;

const PAID_NOTE = "Card payment isn\u2019t switched on for the new site yet. We save your submission and our team emails you a secure payment link.";

type Page = { path: string; title: string; content_raw: string; modified_at: string | null };

async function getPage(id: string) {
  if (!CUSTOM_PAGES[id] && !SIMPLE_PAGE_IDS.includes(id)) return null;
  const r = (await sql`select path, title, content_raw, modified_at from pages where wp_id = ${id} and status = 'publish'`) as Page[];
  return r[0] ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await getPage(id);
  if (!p) return {};
  const meta = CUSTOM_PAGES[id];
  if (!meta) {
    // WordPress default for pages without their own SEO entry: "<page title> – Tokunbo Central", description from the text.
    const description = trimDesc(blocksToHtml(p.content_raw));
    return { title: stripTags(p.title), description, alternates: { canonical: p.path }, openGraph: { type: "website", title: stripTags(p.title), description, url: p.path } };
  }
  return {
    title: { absolute: meta.title }, description: meta.description, alternates: { canonical: p.path },
    openGraph: { type: "website", title: meta.title, description: meta.description, url: p.path, images: meta.image ? [meta.image] : undefined },
  };
}

export default async function AppPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPage(id);
  if (!p) notFound();
  if (!CUSTOM_PAGES[id]) {
    const beehiiv = /data-beehiiv-form="([0-9a-f-]{36})"/.exec(p.content_raw)?.[1];
    return (
      <article className="article page-simple">
        <h1>{stripTags(p.title)}</h1>
        {id === "81" && <TokenBlock block="nominate" />}
        {id === "19" && <TokenBlock block="share" />}
        {p.content_raw.split(/(\[forminator_form id="\d+"\])/).map((part, i) => {
          const fid = /^\[forminator_form id="(\d+)"\]$/.exec(part)?.[1];
          const def = fid ? getSiteForm(fid) : null;
          if (fid) return def ? <Suspense key={i}><SiteForm def={def} paidNote={PAID_FORMS[def.id] && !payReady() ? PAID_NOTE : undefined} /></Suspense> : null;
          return <div key={i} className="content" dangerouslySetInnerHTML={{ __html: blocksToHtml(part) }} />;
        })}
        {/\[tc_contact_form\]/.test(p.content_raw) && <Suspense><ContactForm /></Suspense>}
        {beehiiv && <BeehiivForm id={beehiiv} />}
      </article>
    );
  }
  const html = await renderCustomPage(p.content_raw);
  const json = CUSTOM_PAGES[id]?.jsonLd?.();
  return (
    <div className="wrap custom-page">
      {json && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(json) }} />}
      {CUSTOM_PAGES[id]?.h1 && <h1>{CUSTOM_PAGES[id].h1}</h1>}
      {/* Written by the site team in WordPress; its inline scripts run on page load. */}
      <div className="entry-content" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
