import { notFound } from "next/navigation";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { WP_CSS } from "@/lib/write/assets";
import { AUTHOR_JS, authorPageHtml, personBySlug, personStats } from "@/lib/write/author-page";
import { avatarSrc, SITE_ICON, trimWords } from "@/lib/write/core";
import { ld } from "@/lib/seo";

export async function authorMeta(slug: string, page: number): Promise<Metadata> {
  const a = await personBySlug(slug);
  if (!a) return {};
  const d = a.p.headline || trimWords(a.p.bio, 28);
  const url = `/author/${a.p.slug}/${page > 1 ? `page/${page}/` : ""}`;
  return { title: { absolute: `${a.p.name}, author at Tokunbo Central` }, description: d || undefined, alternates: { canonical: url }, openGraph: { type: "profile", title: a.p.name, url } };
}

// Public author profile (WordPress /author/{nicename}/, snippet 222). Shown for authors and anyone with published stories.
export async function AuthorView({ slug, page }: { slug: string; page: number }) {
  const a = await personBySlug(slug);
  if (!a || !Number.isFinite(page) || page < 1) notFound();
  if (!a.isAuthor && (await personStats(a)).stories === 0) notFound();
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const html = await authorPageHtml(a, page, s?.user.id ?? null);
  const d = a.p.headline || trimWords(a.p.bio, 28);
  const person = { "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: { "@type": "Person", name: a.p.name, description: d, image: a.org ? `https://tokunbocentral.com${SITE_ICON}` : avatarSrc(a.p.name, a.p.image).startsWith("data:") ? undefined : avatarSrc(a.p.name, a.p.image), url: `https://tokunbocentral.com/author/${a.p.slug}/`, sameAs: Object.values(a.p.social).filter(Boolean) } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(person) }} />
      <style dangerouslySetInnerHTML={{ __html: WP_CSS.replace(/body\.tcwp-on\{/g, ".tcwp-page{") + ".tcwp-page{padding-bottom:1px}" }} />
      <div className="tcwp-page" dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: AUTHOR_JS }} />
    </>
  );
}
