import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getListing, blocksToHtml, gateContacts } from "@/lib/content";
import { sql } from "@/lib/db";
import { breadcrumbLd, ld, listingSeo } from "@/lib/seo";

export const revalidate = 300;

const DIR = {
  business: { label: "Business Directory", href: "/directory/" },
  church: { label: "Church Directory", href: "/directory/churches/" },
  mosque: { label: "Mosque Directory", href: "/directory/mosques/" },
} as const;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const l = await getListing((await params).id);
  if (!l) return {};
  const seo = listingSeo(l);
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: l.path },
    openGraph: { title: seo.title, description: seo.description, url: l.path, images: l.featured ? [l.featured] : undefined },
  };
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const l = await getListing((await params).id);
  if (!l) notFound();
  const raw = ((await sql`select content_raw from listings where wp_id = ${l.wp_id}`) as { content_raw: string }[])[0]?.content_raw ?? "";
  const dir = DIR[l.directory];
  const where = [l.city, l.state, l.country].filter(Boolean).join(", ");
  const map = l.lat != null && l.lon != null ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}` : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": l.directory === "business" ? "LocalBusiness" : l.directory === "church" ? "Church" : "Mosque",
    name: l.name, description: l.blurb || undefined,
    address: { "@type": "PostalAddress", addressLocality: l.city || undefined, addressRegion: l.state || undefined, addressCountry: l.country || undefined },
    geo: l.lat != null ? { "@type": "GeoCoordinates", latitude: l.lat, longitude: l.lon } : undefined,
    url: `https://tokunbocentral.com${l.path}`,
  };
  return (
    <article className="article listing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbLd([["Home", "/"], ["Directory", "/directory/"], ...(l.directory === "business" ? [] : [[dir.label, dir.href] as [string, string]]), [l.name, l.path]])) }} />
      <p className="crumbs"><a href="/">Home</a> / <a href={dir.href}>{dir.label}</a></p>
      <h1>{l.name}</h1>
      <div className="listing-facts">
        {l.category && <span className="chip">{l.category}</span>}
        {where && <span>{where}</span>}
        {map && <a href={map} target="_blank" rel="noopener">Map</a>}
      </div>
      <div className="content" dangerouslySetInnerHTML={{ __html: gateContacts(blocksToHtml(raw)) }} />
      {(l.phone || /<td>(Phone|Email|Address)<\/td>/.test(raw)) && (
        <p><a className="btn" href={`/sign-in/?redirect_to=${encodeURIComponent(l.path)}`}>Sign in to see phone &amp; email</a></p>
      )}
      <aside className="listing-cta">
        <p><strong>Have you used {l.name}?</strong> Recommendations, ratings and tips move to the new site in a later step.</p>
      </aside>
    </article>
  );
}
